// Street traffic like GTA (owner, 2026-12-18: "real traffic like gta"; "7 cars … is not gonna cut it … there seems to be no cars on the
// street at all"). Pure simulation, no three.js, so node tests can drive it; people.js `Cars` draws what this computes.
//
//  · Density around HIM: traffic is kept full within RADIUS of the camera (a car every SPACING metres of lane: tight downtown, looser in
//    the suburbs, sparse on the country road); cars spawn out on the edge of that circle and are dropped once well past it. Up to MAX.
//  · Parked cars line every street with a parking lane (TYPES.park), the same ones every time you come back (seeded per slot).
//  · Lanes: right-hand traffic, each car keeps its lane; a right turn takes the kerb lane, a left turn the inner one.
//  · Junctions are driven, not jumped: a smooth curve from one road's lane to the next; roundabouts are circled anticlockwise (island on
//    the left), cul-de-sacs turned round.
//  · Following and braking: the Intelligent Driver Model (each driver its own speed factor and following distance) behind the car ahead,
//    across junctions too; slows before a turn.
//  · Traffic lights: every signal junction cycles its two road axes (green, amber, all-red), offset per junction. Red stops at the stop
//    line; amber stops if there is room to stop. A car never enters a junction it can't clear. Unsignalled junctions and roundabouts:
//    yield to whoever is already crossing.
//  · Buses pull up at their stops and wait; `blockers` (his car, him in the road) are braked for, and so are `peds` (anyone on
//    foot in a car's lane ahead: the crowd crossing), harder than for a car.
//  · The clock sets the flow (`hour`, from the sky): rush hours full, midday steady, late night thin (flowAt). Surplus cars leave at
//    the edge of view, never in front of him.
//  · Lane changes: on roads with two lanes each way a driver stuck behind someone slower moves over when the other lane has room
//    ahead and the car behind there won't have to brake hard (MOBIL-style); the move is a smooth 2.5 s drift with a blinker.
//  · Delivery vans (step vans, cargo vans, box trucks) double-park mid-block in the kerb lane with their hazards on while they
//    unload (15-25 s); cars behind go round them on two-lane roads, or wait and honk where they can't.
//  · Horns: held up for no reason (a green light and the car in front not moving, or him standing in the road) a driver honks;
//    `events` collects them for the game to play.
import {FULL} from './full.js';
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b)=>[a[0]+b[0],a[1]+b[1]],mul=(a,s)=>[a[0]*s,a[1]*s],dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const len=a=>Math.hypot(a[0],a[1]);
const _pa=[0,0],_pt=[0,0],_pq={x:0,z:0,yaw:0};
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,2246822507);h^=h>>>13;h=Math.imul(h,3266489909);h^=h>>>16;return (h>>>0)/4294967296;};
export const LIGHT={G:20,Y:3.5,AR:1.5};export const CYCLE=2*(LIGHT.G+LIGHT.Y+LIGHT.AR);
// city 12 m (owner, 2026-12-18: "make the traffic much more dense in the city"; was 24): about double the cars at rush hour. That density
// jammed the grid until drivers avoid a backed-up road out (backedUp, choose) and change their mind after 6 s waiting at the line for room.
// suburbs (owner, 2026-12-21: "too much traffic in the suburbs, lower that a lot"): a neighbour's car now and then. Empire Avenue is a city
// street up to the bridge and a neighbourhood road past it; it carried downtown's traffic through the middle of the houses.
// Empire Hills' private roads (style 'estate'): a resident's car now and then, and never a bus, truck or anything big (2026-12-22, a city
// bus was driving up through the gate)
// half of all that since 2026-12-28 (owner: "lower the traffic all around"), all of it again on a computer (full.js)
const SPACING=FULL?{city:12,suburb:260,country:90,estate:320}:{city:24,suburb:520,country:180,estate:640},AVENUE_SOUTH=FULL?170:340,SOUTH_Z=100;   // south of the river
const BIG=new Set(['bus','delivery','police']);const estateOK=(t,c)=>t.style!=='estate'||!BIG.has(c.kind||'car');
const suburban=e=>e.t.style==='suburb'||e.mid[1]>SOUTH_Z;
const STOP_BACK=4.6;   // the painted stop line, metres back from the junction mouth (roadmesh.js)
const IDM={a:1.8,b:3.2,T:1.25,s0:2.2};
// share of the full traffic by hour (0-24): rush 7:00-9:30 and 16:00-19:00, quiet 1:00-5:00
const FLOW=[[0,.42],[1,.28],[4.5,.22],[6,.55],[7.2,1],[9.5,1],[10.5,.85],[15.5,.88],[16.5,1],[19,1],[20,.7],[22,.55],[24,.42]];
export function flowAt(h){h=((h%24)+24)%24;for(let i=1;i<FLOW.length;i++){const [h1,v1]=FLOW[i],[h0,v0]=FLOW[i-1];if(h<=h1)return v0+(v1-v0)*(h-h0)/(h1-h0||1);}return FLOW[0][1];}
const SHIFT_T=2.5,HONK_AFTER=2.2,HONK_GAP=6;

export class Traffic{
  constructor(net,{rng=Math.random,types=[],max=320,radius=230,parked=true,allow=null}={}){
    this.net=net;this.R=rng;this.types=types;this.max=max;this.radius=radius;this.useParked=parked;this.allow=allow;
    this.cars=[];this.parked=[];this.blockers=[];this.peds=[];this.events=[];this.hour=12;this.time=0;this.focus=null;this.uid=0;this.parkedOn=new Map();this.keepClear=[];
    this.edges=net.edges.filter(e=>e.t.lanes>0);this.node={};for(const k of net.nodes)this.node[k.id]=k;
    this.out={};for(const e of this.edges){(this.out[e.a]=this.out[e.a]||[]).push({e,dir:1});(this.out[e.b]=this.out[e.b]||[]).push({e,dir:-1});}
    for(const e of this.edges){const m=e.line.at(e.line.len/2);e.mid=m;e.quiet=suburban(e);e.spacing=e.t.style==='estate'?SPACING.estate:e.t.style==='suburb'?SPACING.suburb:e.quiet?AVENUE_SOUTH:SPACING[e.t.style]||(FULL?40:80);}
    // signals: legs grouped into two axes
    this.sig={};for(const k of net.nodes){if(!k.signal)continue;const ref=k.legs[0].ang,off=hash(k.id)*CYCLE;
      const grp=k.legs.map(g=>{let d=Math.abs(((g.ang-ref)%Math.PI+Math.PI)%Math.PI);d=Math.min(d,Math.PI-d);return d<Math.PI/4?0:1;});
      this.sig[k.id]={off,grp,legs:k.legs};}
    // bus stops: kerbside on longer city streets, both directions (seeded, so the same every time)
    this.busStops=[];for(const e of this.edges){if(e.t.style!=='city'||e.quiet||e.s1-e.s0<34||hash('bus'+e.id)>.5)continue;
      for(const dir of [1,-1]){const s=(e.s0+e.s1)/2+dir*Math.min(8,(e.s1-e.s0)/2-12);this.busStops.push({e,dir,s,id:`${e.id}${dir>0?'+':'-'}`});}}
    this.stopOn=new Map();for(const b of this.busStops)this.stopOn.set(`${b.e.id}|${b.dir}`,b);
    this.typeW=types.reduce((a,t)=>a+(t.weight||1),0);
  }
  // ---- lights
  light(nodeId,leg,t=this.time){const S=this.sig[nodeId];if(!S)return null;const P=CYCLE,G=LIGHT.G,Y=LIGHT.Y;
    const tt=(((t+S.off)%P)+(S.grp[leg]?P/2:0))%P;return tt<G?'g':tt<G+Y?'y':'r';}
  // seconds until this leg's light changes
  lightLeft(nodeId,leg,t=this.time){const S=this.sig[nodeId];if(!S)return 99;const P=CYCLE,G=LIGHT.G,Y=LIGHT.Y;
    const tt=(((t+S.off)%P)+(S.grp[leg]?P/2:0))%P;return tt<G?G-tt:tt<G+Y?G+Y-tt:P-tt;}
  legOf(nodeId,e,atA){const k=this.node[nodeId];if(!k||!k.legs)return -1;return k.legs.findIndex(g=>g.e===e&&g.atA===atA);}
  // ---- geometry
  laneOff(e,lane){return e.t.median/2+e.t.lw*(lane+.5);}
  // off is measured to the RIGHT of the way the car drives (heading h: right = (-h.z, h.x) on this map; +x is east, +z south).
  // Until 2026-12-19 it was (h.z, -h.x), the left, so every car drove on the left like the UK (owner: "the cars drive on the wrong side").
  pose(e,dir,s,off){const p=e.line.at(s,_pa),t=e.line.tan(s,_pt);return {x:p[0]-t[1]*off*dir,z:p[1]+t[0]*off*dir,yaw:Math.atan2(t[0]*dir,t[1]*dir),t:mul(t,dir)};}
  // the same, into one reused object (for place(), every car every frame); only x, z and yaw
  poseXY(e,dir,s,off){const p=e.line.at(s,_pa),t=e.line.tan(s,_pt),q=_pq;q.x=p[0]-t[1]*off*dir;q.z=p[1]+t[0]*off*dir;q.yaw=Math.atan2(t[0]*dir,t[1]*dir);return q;}
  endS(e,dir){return dir>0?e.s1:e.s0;}startS(e,dir){return dir>0?e.s0:e.s1;}endNode(e,dir){return dir>0?e.b:e.a;}
  // the vehicle models in use (people.js Cars' rotating pool): new cars and new parked rows come from these
  setTypes(types){this.types=types;this.movers=types.filter(t=>t.kind!=='bikepark');this.typeW=this.movers.reduce((a,t)=>a+(t.weight||1),0);}
  pickType(){let x=this.R()*this.typeW;const L=this.movers||this.types;for(const t of L){if((x-=(t.weight||1))<0)return t;}return L[0];}
  // ---- choosing the road after a junction
  // a road out whose first stretch is a standing queue (any lane): drivers avoid it when they have another way (dense traffic)
  backedUp(e,dir,me){if(!this.tracks)return false;const p2=this.startS(e,dir)*dir;
    for(let l=0;l<e.t.lanes;l++){const a=this.tracks.get(this.key(e,dir,l));if(!a)return false;const q=a.find(q=>q.c!==me&&!q.c.path&&q.p>p2-.5);if(!q||q.c.v>=3||q.p-p2>14)return false;}
    return true;}
  choose(c){const id=this.endNode(c.e,c.dir),opts=(this.out[id]||[]).filter(o=>!(o.e===c.e&&o.dir===-c.dir)&&estateOK(o.e.t,c));
    const tin=this.pose(c.e,c.dir,this.endS(c.e,c.dir),0).t;
    if(!opts.length)return {e:c.e,dir:-c.dir,lane:c.lane,turn:'u'};
    let tot=0;const w=opts.map(o=>{const t=this.pose(o.e,o.dir,this.startS(o.e,o.dir),0).t,d=dot(tin,t),x=tin[0]*t[1]-tin[1]*t[0];
      const kind=d>.7?'s':x>0?'r':'l';const wt=(kind==='s'?3:kind==='r'?1.3:1)*(this.backedUp(o.e,o.dir,c)?.08:1);tot+=wt;return {o,kind,wt};});
    let r=this.R()*tot;let pick=w[w.length-1];for(const q of w){if((r-=q.wt)<0){pick=q;break;}}
    if(c.goal){const E=this.route(c,opts);if(E)pick=w[opts.indexOf(E)]||pick;}
    const n=pick.o.e.t.lanes,lane=pick.kind==='r'?n-1:pick.kind==='l'?0:Math.min(c.lane,n-1);
    return {e:pick.o.e,dir:pick.o.dir,lane,turn:pick.kind};}
  // the first turn of the shortest way by road to c.goal (its nearest street), from the junction ahead
  route(c,opts){const g=c.goal;if(!g.e||g.ex!==g.x||g.ez!==g.z){let bd=1e9;g.ex=g.x;g.ez=g.z;for(const e of this.edges){const bb=e.bb2||(e.bb2=bbox(e.line.p));if(g.x<bb[0]-60||g.x>bb[2]+60||g.z<bb[1]-60||g.z>bb[3]+60)continue;for(let s=e.s0;s<=e.s1;s+=6){const p=e.line.at(s,_pa),d=Math.hypot(p[0]-g.x,p[1]-g.z);if(d<bd){bd=d;g.e=e;}}}}
    if(!g.e)return null;const D=new Map(),Q=[];for(const o of opts){const L=Math.abs(o.e.s1-o.e.s0);Q.push([o.e===g.e?0:L,o,o]);}
    for(let n=0;Q.length&&n<400;n++){let k=0;for(let i=1;i<Q.length;i++)if(Q[i][0]<Q[k][0])k=i;const [d,o,first]=Q.splice(k,1)[0];if(o.e===g.e)return first;const id=this.endNode(o.e,o.dir);if(D.has(id))continue;D.set(id,d);
      for(const q of this.out[id]||[])if(!(q.e===o.e&&q.dir===-o.dir))Q.push([d+(q.e===g.e?0:Math.abs(q.e.s1-q.e.s0)),q,first]);}
    return null;}
  // the nearest point of any street to a place (rides.js), within r metres
  nearestRoad(x,z,r=160){let best=null,bd=r;for(const e of this.edges){const bb=e.bb2||(e.bb2=bbox(e.line.p));if(x<bb[0]-r||x>bb[2]+r||z<bb[1]-r||z>bb[3]+r)continue;for(let s=e.s0+4;s<=e.s1-4;s+=4){const p=e.line.at(s,_pa),d=Math.hypot(p[0]-x,p[1]-z);if(d<bd&&(!this.allow||this.allow(p[0],p[1]))){bd=d;best={x:p[0],z:p[1]};}}}return best;}
  // send a car of this type to (x, z) from a street out of his sight, blue lights on; null = no street free for it right now
  send(type,x,z,{min=70,max=200,ride=false}={}){if(!this.focus)return null;const [fx,fz]=this.focus;let best=null,bs=1e9;for(const e of this.nearEdges(max)){if(e.s1-e.s0<18||e.t.style==='estate'&&BIG.has(type.kind)&&type.kind!=='police')continue;for(const dir of [1,-1])for(let s=e.s0+7;s<e.s1-7;s+=9){const lane=0,p=this.pose(e,dir,s,this.laneOff(e,lane)),d=Math.hypot(p.x-fx,p.z-fz);if(d<min||d>max||this.allow&&!this.allow(p.x,p.z))continue;
        if(this.cars.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<11))continue;let w=Math.abs(d-110)+((s*13+(e.id?String(e.id).length:0)*31)%25);
        // someone's ride: already on his street and coming toward him, with the fewest cars waiting between
        if(ride){const gx=x-p.x,gz=z-p.z,L=Math.hypot(gx,gz)||1,al=(gx*Math.sin(p.yaw)+gz*Math.cos(p.yaw))/L;w=L+(1-al)*160;for(const q of this.cars){const u=((q.x-p.x)*gx+(q.z-p.z)*gz)/L;if(u>0&&u<L&&Math.abs((q.x-p.x)*gz-(q.z-p.z)*gx)/L<5)w+=q.v<2?26:8;}}
        if(w<bs){bs=w;best=[e,dir,lane,s];}}}
    if(!best)return null;const c=this.spawn(best[0],best[1],best[2],best[3],type);if(!c)return null;c.goal={x,z};c.siren=true;c.f=1.55;c.v=12;return c;}
  // the drive through the junction: a curve from this lane to the next one's
  pathFor(c,nx){const id=this.endNode(c.e,c.dir),k=this.node[id];
    const A=this.pose(c.e,c.dir,this.endS(c.e,c.dir),this.laneOff(c.e,c.lane)),B=this.pose(nx.e,nx.dir,this.startS(nx.e,nx.dir),this.laneOff(nx.e,nx.lane));
    const P0=[A.x,A.z],P2=[B.x,B.z],pts=[P0];
    if(k&&(k.kind==='ring'||k.kind==='bulb')){const c0=k.c,rm=k.kind==='ring'?(k.r0+k.r1)/2+.6:Math.max(3,k.r*.55);
      const a0=Math.atan2(P0[1]-c0[1],P0[0]-c0[0]);let a1=Math.atan2(P2[1]-c0[1],P2[0]-c0[0]);while(a1<=a0+.35)a1+=Math.PI*2;
      const n=Math.max(4,Math.ceil((a1-a0)*6));for(let i=0;i<=n;i++){const a=a0+.18+(a1-a0-.36)*i/n;pts.push([c0[0]+Math.cos(a)*rm,c0[1]+Math.sin(a)*rm]);}}
    else{const d=len(sub(P2,P0)),kk=Math.max(2,d*.42)*(nx.turn==='u'?2.2:1);const C1=add(P0,mul(A.t,kk)),C2=sub(P2,mul(B.t,kk));
      for(let i=1;i<12;i++){const u=i/12,v=1-u;pts.push([v*v*v*P0[0]+3*v*v*u*C1[0]+3*v*u*u*C2[0]+u*u*u*P2[0],v*v*v*P0[1]+3*v*v*u*C1[1]+3*v*u*u*C2[1]+u*u*u*P2[1]]);}}
    pts.push(P2);const cum=[0];for(let i=1;i<pts.length;i++)cum.push(cum[i-1]+len(sub(pts[i],pts[i-1])));
    return {pts,cum,L:cum[cum.length-1],u:0,node:id,to:nx};}
  pathAt(p,u){const {pts,cum}=p;let i=1;while(i<cum.length-1&&cum[i]<u)i++;const a=pts[i-1],b=pts[i],f=Math.min(1,Math.max(0,(u-cum[i-1])/((cum[i]-cum[i-1])||1)));
    return {x:a[0]+(b[0]-a[0])*f,z:a[1]+(b[1]-a[1])*f,yaw:Math.atan2(b[0]-a[0],b[1]-a[1])};}
  // ---- spawning around the camera
  setFocus(x,z){const jump=!this.focus||Math.hypot(x-this.focus[0],z-this.focus[1])>this.radius*.8;this.focus=[x,z];
    if(jump){this.cars.length=0;this.parkedOn.clear();this.parked.length=0;this.fill(true);this.parkAround();}}
  // only streets cars may use right now: downtown's, across the river, used to count toward how many cars the suburbs got, and all of them
  // were squeezed in between the houses (170 at rush hour; measured 2026-12-21)
  nearEdges(r){const [fx,fz]=this.focus;return this.edges.filter(e=>{if(this.allow&&!this.allow(e.mid[0],e.mid[1]))return false;const bb=e.bb2||(e.bb2=bbox(e.line.p));return fx>bb[0]-r&&fx<bb[2]+r&&fz>bb[1]-r&&fz<bb[3]+r;});}
  target(){let lane=0;for(const e of this.nearEdges(this.radius)){const L=e.s1-e.s0;lane+=L*e.t.lanes*2/e.spacing;}return Math.min(this.max,Math.round(lane*.55*flowAt(this.hour)));}
  // him and his car, wherever they are right now (main.js): nothing may appear on top of them when the streets fill after a jump
  clearOf(x,z,r){const L=this.where?this.where():[];return !L.some(q=>q&&Math.hypot(q.x-x,q.z-z)<r);}
  // all: the lot at once (he has just arrived). Otherwise a few tries a step until it is done (2026-12-27, the lag: a busy block's missing cars were all looked for in one picture)
  fill(all){this.job=null;if(!this.focus||!this.types.length)return;const want=this.target(),edges=this.nearEdges(this.radius);
    if(!edges.length)return;
    // weight by lane length so busy roads get more
    const w=edges.map(e=>(e.s1-e.s0)*e.t.lanes/e.spacing),tot=w.reduce((a,b)=>a+b,0);
    const J={all,want,edges,w,tot,left:want*25+1};if(all)this.fillMore(J,Infinity);else this.job=J;}
  fillMore(J,n){const {all,want,edges,w,tot}=J,R=this.radius,[fx,fz]=this.focus;
    while(this.cars.length<want&&--J.left>0){if(n--<=0)return false;let r=this.R()*tot,e=edges[0];for(let i=0;i<edges.length;i++){if((r-=w[i])<0){e=edges[i];break;}}
      const L=e.s1-e.s0;if(L<18)continue;const dir=this.R()<.5?1:-1,lane=Math.floor(this.R()*e.t.lanes),s=this.startS(e,dir)+dir*(6+this.R()*Math.max(0,L-22));/* from 6 m in to 16 m short of the junction: always behind its stop line */const p=this.pose(e,dir,s,this.laneOff(e,lane));
      const d=Math.hypot(p.x-fx,p.z-fz);if(d>R)continue;if(!all&&d<R*.62)continue;   // new cars appear out at the edge, not in front of him
      if(this.allow&&!this.allow(p.x,p.z))continue;
      if(this.cars.some(c=>!c.path&&c.e===e&&c.dir===dir&&c.lane===lane&&Math.abs(c.s-s)<15))continue;
      if(!this.clearOf(p.x,p.z,18)||this.cars.some(c=>c.round&&Math.hypot(c.x-p.x,c.z-p.z)<15))continue;
      if((this.clearOn(e)||[]).some(([a,b])=>s>a-7&&s<b+7))continue;   // not across a driveway
      this.spawn(e,dir,lane,s);}return true;}
  spawn(e,dir,lane,s,type=this.pickType()){if(e.t.style==='estate'){let k=0;while(BIG.has(type.kind||'car')&&k++<12)type=this.pickType();if(BIG.has(type.kind||'car'))return null;}const c={id:++this.uid,type:type.id,kind:type.kind||'car',len:type.len||4.6,e,dir,lane,s,
      v:Math.min(e.t.speed,8)*(.6+this.R()*.4),f:type.kind==='bus'?.72:.85+this.R()*.3,T:IDM.T*(.8+this.R()*.5),path:null,next:null,brake:false,dwell:0,served:null,
      paint:this.R(),x:0,z:0,yaw:0};this.place(c);this.cars.push(c);return c;}
  // driveways (his garage door, {x,z,r}): nobody parks there, and a queue leaves the gap open. Where each one lies along e, as [from, to]
  clearOn(e){if(!this.keepClear.length)return null;let L=this._clear||(this._clear=new Map()),v=L.get(e.id);if(v!==undefined)return v;v=[];
    for(const k of this.keepClear){let a=null,b=null;for(let s=e.s0;s<=e.s1;s+=.5){const p=e.line.at(s);if(Math.hypot(p[0]-k.x,p[1]-k.z)<k.reach){const n=s;if(a===null)a=n;b=n;}}
      if(a!==null){let best=a,bd=1e9;for(let s=a;s<=b;s+=.5){const p=e.line.at(s),d=Math.hypot(p[0]-k.x,p[1]-k.z);if(d<bd){bd=d;best=s;}}v.push([best-k.r,best+k.r]);}}
    if(!v.length)v=null;L.set(e.id,v);return v;}
  // a free kerbside parking spot near (x, z), in a street's parking lane (owner, 2026-12-22: his car was left in the only driving lane
  // of Flagler Street, traffic went round it, and the bus pulling back in was right in front of him when he drove off). Nearest first;
  // free(x,z,yaw) is the caller's own fit test (his car against walls); never on another parked car or a kept-clear door.
  // room: nobody parked within a car length and a half of it, so he can pull straight out (2026-12-23: "my car still breaks when i get in
  // it": he was put bumper to bumper behind a parked car and the first touch of the gas was a crash). Tight only when there is nothing else.
  kerbSpot(x,z,r=18,free=null,len=4.6){return this.kerbSpot1(x,z,Math.max(r,40),free,len,true)||this.kerbSpot1(x,z,r,free,len,false);}
  kerbSpot1(x,z,r,free,len,room){let best=null,bd=r;
    for(const e of this.edges){if(!(e.t.park>0))continue;const bb=e.bb2||(e.bb2=bbox(e.line.p));if(x<bb[0]-r-8||x>bb[2]+r+8||z<bb[1]-r-8||z>bb[3]+r+8)continue;
      const off=e.t.median/2+e.t.lanes*e.t.lw+e.t.park/2;
      for(const side of [1,-1])for(let s=e.s0+6;s<=e.s1-6;s+=1){const p=this.pose(e,side,s,off),d=Math.hypot(p.x-x,p.z-z);if(d>=bd)continue;
        if(this.parked.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<(room?10.5:len+.8))||this.cars.some(q=>Math.hypot(q.x-p.x,q.z-p.z)<(q.len||4.6)/2+len/2+.5))continue;
        if(this.keepClear.some(k=>Math.hypot(p.x-k.x,p.z-k.z)<k.r+len/2+.6))continue;if(free&&!free(p.x,p.z,p.yaw))continue;bd=d;best={x:p.x,z:p.z,yaw:p.yaw};}}
    return best;}
  // is (x, z) in a driving lane (not the parking lane, not off the road)?
  inLane(x,z){for(const e of this.edges){const bb=e.bb2||(e.bb2=bbox(e.line.p));if(x<bb[0]-14||x>bb[2]+14||z<bb[1]-14||z>bb[3]+14)continue;const w=e.t.median/2+e.t.lanes*e.t.lw;
      for(let s=e.s0;s<=e.s1;s+=1){const p=e.line.at(s);if(Math.hypot(p[0]-x,p[1]-z)<w-.3)return true;}}return false;}
  // a car he took (theftPlay.js): off the street, and not back in the same space when he comes round again
  take(c){(this.taken||(this.taken=new Set())).add(c.id);this.cars=this.cars.filter(q=>q!==c);for(const [id,l] of this.parkedOn)if(l.includes(c))this.parkedOn.set(id,l.filter(q=>q!==c));this.parked=this.parked.filter(q=>q!==c);}
  parkAround(){if(!this.useParked||!this.focus)return;const keep=new Set();
    for(const e of this.nearEdges(this.radius)){if(!(e.t.park>0))continue;keep.add(e.id);if(this.parkedOn.has(e.id))continue;const list=[];
      for(const side of [1,-1])for(let s=e.s0+9,i=0;s<e.s1-9;s+=6.6,i++){const h=hash(`pk${e.id}|${side}|${i}`);if(h>(e.quiet?.14:.5))continue;   // suburb families park in their drives
        const t=this.types[Math.floor(hash(`pt${e.id}|${side}|${i}`)*this.types.length)];if(!t||t.kind==='bus'||t.kind==='police'||t.kind==='bike')continue;   // that one has its rider on it: it rides. The same bike with nobody on it (kind 'bikepark') stands parked
        const p=this.pose(e,side,s,e.t.median/2+e.t.lanes*e.t.lw+e.t.park/2);if(this.allow&&!this.allow(p.x,p.z))continue;if((this.his||[]).some(h=>this.boxesIn(h,p))||!this.clearOf(p.x,p.z,t.len/2+3.2)||this.keepClear.some(k=>Math.hypot(p.x-k.x,p.z-k.z)<k.r+t.len/2+.6))continue;
        list.push({id:`p${e.id}.${side}.${i}`,type:t.id,kind:'parked',x:p.x,z:p.z,yaw:p.yaw,paint:hash(`pc${e.id}|${side}|${i}`),parked:true,brake:false});}
      this.parkedOn.set(e.id,list);}
    // car parks: about half full, the same cars in the same bays each time (this.lots: [{id,spots:[{x,z,yaw}],cx,cz}])
    for(const L of this.lots||[]){if(Math.hypot(L.cx-this.focus[0],L.cz-this.focus[1])>260)continue;const k='lot:'+L.id;keep.add(k);if(this.parkedOn.has(k))continue;const list=[];
      L.spots.forEach((p,i)=>{const H=n=>{let h=Math.imul(i+1,2654435761)^Math.imul(n+3,1597334677);h=Math.imul(h^h>>>15,2246822519);h=Math.imul(h^h>>>13,3266489917);return ((h^h>>>16)>>>0)/4294967296;};if(H(0)>L.full)return;const T=this.types.filter(t=>t&&!['bus','police','bike'].includes(t.kind)&&t.len<5.3),t=T[Math.floor(H(1)*T.length)];if(!t)return;
        list.push({id:`${k}.${i}`,type:t.id,kind:'parked',x:p.x,z:p.z,yaw:p.yaw+(H(2)<.25?Math.PI:0),paint:H(3),parked:true,brake:false});});this.parkedOn.set(k,list);}
    for(const id of [...this.parkedOn.keys()])if(!keep.has(id))this.parkedOn.delete(id);
    if(this.taken)for(const [id,l] of this.parkedOn)if(l.some(c=>this.taken.has(c.id)))this.parkedOn.set(id,l.filter(c=>!this.taken.has(c.id)));
    this.roomForHis();this.parked=[...this.parkedOn.values()].flat();}
  // a car already standing right in front of or behind his is gone by the time he comes back to it: he pressed the gas and drove
  // straight into it ("my car still breaks when i get in it", 2026-12-23). Only one he can't see, or when his car has just been put
  // there; never one in a car park's bay.
  // 24 m clear in front of his car and 9 behind, along his own kerb only
  boxesIn(h,p){const s=Math.sin(h[2]||0),c=Math.cos(h[2]||0),x=p.x-h[0],z=p.z-h[1],a=x*s+z*c;return Math.abs(x*c-z*s)<3.4&&a>-9&&a<24;}
  // the moment he gets in, whatever is still parked in his way out is gone: the view is swinging round behind the car right then
  letHimOut(h){for(const [id,l] of this.parkedOn){if(String(id).startsWith('lot:'))continue;const out=l.filter(c=>!this.boxesIn(h,c));if(out.length!==l.length)this.parkedOn.set(id,out);}this.parked=[...this.parkedOn.values()].flat();}
  roomForHis(){const was=this.hisWas||[];this.hisWas=(this.his||[]).map(h=>h.slice());
    if(this.hisDriving)return;for(const h of this.hisWas){const put=!was.some(w=>Math.hypot(w[0]-h[0],w[1]-h[1])<40);
      for(const [id,l] of this.parkedOn){if(String(id).startsWith('lot:'))continue;const out=l.filter(c=>!(this.boxesIn(h,c)&&(put||c.vis===false)));if(out.length!==l.length)this.parkedOn.set(id,out);}}}
  // ---- one step
  // a siren behind: cars draw apart to the two sides of the road and a police car or an ambulance comes through down the middle of them (it used to wait in the queue)
  giveWay(dt,leaderIn){const S=this._sir||(this._sir=[]);S.length=0;for(const c of this.cars)if(c.siren&&!c.there)S.push(c);
    for(const c of this.cars){if(!c.siren){let t=0;for(const q of S){const dx=c.x-q.x,dz=c.z-q.z;if(dx*dx+dz*dz>2600)continue;const sn=Math.sin(q.yaw),cs=Math.cos(q.yaw),f=dx*sn+dz*cs,l=Math.abs(dx*cs-dz*sn);if(f>-9&&f<50&&l<13&&Math.abs(Math.cos(c.yaw-q.yaw))>.8){t=c.e.t.lanes>1&&c.lane===0?-.8:.8;break;}}
        const w=c.pull||0;if(t||w){const q=dt*(.3+Math.min(1,c.v)*.7);c.pull=w+Math.max(-q,Math.min(q,t-w));if(!t&&Math.abs(c.pull)<.02)c.pull=0;}continue;}
      if(!S.includes(c)&&!c.mid)continue;let to=0;if(!c.path&&!c.there){const p=c.s*c.dir,L=leaderIn(this.key(c.e,c.dir,c.lane),p),T=c.e.t,g=L?L.p-p-(L.c.len+c.len)/2:99;
        if(L&&!L.c.siren&&g<(c.mid?16:30)&&(L.c.v<7||c.mid)||c.mid&&this.cars.some(o=>o!==c&&!o.siren&&o.e===c.e&&o.dir===c.dir&&Math.abs(o.s-c.s)<(o.len+c.len)/2+2)){const off=this.laneOff(c.e,c.lane),mid=T.lanes>1?T.median/2+T.lw:T.median>1?off:0;to=off-mid;}}
      else if(c.path)to=c.mid||0;if(to)c.midTo=Math.abs(to);const w=c.mid||0,d=dt*(.5+c.v*.35);c.mid=w+Math.max(-d,Math.min(d,to-w));if(!to&&Math.abs(c.mid)<.02)c.mid=0;}}
  place(c){if(c.path){c.yaw0=undefined;const q=this.pathAt(c.path,c.path.u);c.x=q.x;c.z=q.z;c.yaw=q.yaw;}else{const q=this.poseXY(c.e,c.dir,c.s,this.laneOff(c.e,c.lane)+(c.shift||0)-(c.round||0));c.x=q.x;c.z=q.z;c.yaw0=q.yaw;c.yaw=q.yaw+(c.shift?Math.atan2(-(c.shiftV||0),Math.max(2,c.v)):0)+(c.roundV?Math.max(-.5,Math.min(.5,Math.atan2(c.roundV,Math.max(1.5,c.v)))):0);}
    {const k=(c.mid||0)-(c.pull||0);if(k){const y=c.yaw0??c.yaw;c.x+=Math.cos(y)*k;c.z-=Math.sin(y)*k;}}if(c.ko){c.x+=c.ko.x;c.z+=c.ko.z;c.yaw+=c.ko.yaw;}}   // knocked off its line by a crash (crashCore.js)   // drifting over: nose a little into the move
  stopKey(e,dir){const K=e._sk||(e._sk=[]);return K[dir>0?1:0]||(K[dir>0?1:0]=`${e.id}|${dir}`);}
  // lane key: made once per edge, direction and lane and kept on the edge (a new string per car per frame was most of the traffic's
  // per-frame garbage, which made the browser stop and clean up: the hitches, 2026-12-21)
  key(e,dir,lane){const K=e._lk||(e._lk=[[],[]]),L=K[dir>0?1:0];return L[lane]||(L[lane]=`${e.id}|${dir}|${lane}`);}
  step(dt){if(!dt)return;dt=Math.min(dt,.1);this.time+=dt;if(this.events.length>40)this.events.splice(0,this.events.length-40);
    // lanes, front to back
    // reused frame to frame (cleared, not rebuilt); an empty lane reads the same as a missing one everywhere it is looked up
    const tracks=this.tracks||(this.tracks=new Map()),pool=this._tp||(this._tp=[]);let used=0;for(const a of tracks.values())a.length=0;
    const put=(k,c,p)=>{let a=tracks.get(k);if(!a)tracks.set(k,a=[]);const q=pool[used]||(pool[used]={c:null,p:0});used++;q.c=c;q.p=p;a.push(q);};
    for(const c of this.cars){if(c.path){const to=c.path.to;put(this.key(to.e,to.dir,to.lane),c,this.startS(to.e,to.dir)*to.dir-(c.path.L-c.path.u));}
      else put(this.key(c.e,c.dir,c.lane),c,c.s*c.dir);}
    for(const a of tracks.values())a.sort((x,y)=>x.p-y.p);
    const inJunction=this._inJ||(this._inJ=new Map());for(const a of inJunction.values())a.length=0;
    for(const c of this.cars)if(c.path){let a=inJunction.get(c.path.node);if(!a)inJunction.set(c.path.node,a=[]);a.push(c);}
    const leaderIn=(k,p)=>{const a=tracks.get(k);if(!a)return null;for(const q of a)if(q.p>p+.01)return q;return null;};
    const askers=this.askers||(this.askers=[]);askers.length=0;for(const c of this.cars)if(c.ask&&!c.path&&c.ask.e===c.e)askers.push(c);
    this.packNear();const NBL=this._nb||(this._nb=[]),NPL=this._np||(this._np=[]);const OB=this._ob||(this._ob=[]);let nOb=0;let me=null;const ob=(gap,vl,why,who)=>{if(me&&(why==='lead'&&who&&!who.siren||why==='box'))return;const o=OB[nOb]||(OB[nOb]=[0,0,'',null]);nOb++;o[0]=gap;o[1]=vl;o[2]=why;o[3]=who||null;};
    this.giveWay(dt,leaderIn);
    for(const c of this.cars){nOb=0;me=c.siren&&Math.abs(c.mid||0)>.75*(c.midTo||9)?c:null;let p,vmax;
      if(c.path){const to=c.path.to;p=this.startS(to.e,to.dir)*to.dir-(c.path.L-c.path.u);const L=leaderIn(this.key(to.e,to.dir,to.lane),p);
        if(L)ob(L.p-p-(L.c.len+c.len)/2,L.c.v,'lead',L.c);vmax=to.turn==='s'?10:6.5;}
      else{p=c.s*c.dir;const e=c.e,rem=(this.endS(e,c.dir)-c.s)*c.dir;vmax=e.t.speed*c.f*(c.limp||1);if(c.pull&&!c.siren)vmax=Math.min(vmax,3.2);
        if(c.goal){const gd=Math.hypot(c.goal.x-c.x,c.goal.z-c.z);if(gd<13||c.there&&gd<24||gd<34&&gd>(c.goalD??1e9)+.05){c.there=true;ob(.05,0,'hit');}else c.there=false;c.goalD=gd;}
        if(!c.next&&rem<45)c.next=this.choose(c);
        const L=leaderIn(this.key(e,c.dir,c.lane),p);
        if(L)ob(L.p-p-(L.c.len+c.len)/2,L.c.v,'lead',L.c);
        else if(c.next){const nx=c.next,k2=this.key(nx.e,nx.dir,nx.lane),a=tracks.get(k2),p2=this.startS(nx.e,nx.dir)*nx.dir;
          let first=null;if(a)for(let i=0;i<a.length;i++){const q=a[i];if(q.p>p2-30&&q.c!==c){first=q;break;}}if(first)ob(rem+12+(first.p-p2)-(first.c.len+c.len)/2,first.c.v,'lead',first.c);}
        const K=this.clearOn(e);if(K)for(const [a,b] of K){const from=c.dir>0?a:-b,to=c.dir>0?b:-a,g=from-p-c.len/2;   // a driveway ahead: in only when there's room to clear it
          if(g<-.5||g>40)continue;const beyond=L?L.p-L.c.len/2:1e9,nd=rem-STOP_BACK-.4+p;let room=beyond;
          if(this.sig[this.endNode(e,c.dir)]&&c.next){const lg=this.legOf(this.endNode(e,c.dir),e,c.dir<0);if(lg>=0&&this.light(this.endNode(e,c.dir),lg)!=='g')room=Math.min(room,nd);}
          if(room-to<c.len+IDM.s0&&to+c.len<nd&&(!L||L.c.v<3||room<beyond))ob(g,0,'clear');}
        if(c.next){// slow for the turn
          const vt=c.next.turn==='s'?11:c.next.turn==='u'?4:6.5;vmax=Math.min(vmax,Math.sqrt(vt*vt+2*2.4*Math.max(0,rem-2)));
          const node=this.endNode(e,c.dir),k=this.node[node],stopGap=rem-STOP_BACK-c.len/2-.4;
          if(stopGap>-1){let stop=false,why='';
            if(this.sig[node]){const lg=this.legOf(node,e,c.dir<0),st=lg<0?'g':this.light(node,lg);
              if(c.siren)vmax=Math.min(vmax,Math.max(7,Math.sqrt(49+2*3*Math.max(0,stopGap))));else if(st==='r')stop=why='red';else if(st==='y'){// amber: go only if the line is reached before red; otherwise stop if there is room (hard braking allowed)
                const left=this.lightLeft(node,lg),canClear=stopGap+.4<c.v*left*.9,canStop=stopGap>c.v*c.v/(2*7.5);
                const comfy=stopGap>c.v*c.v/(2*3.5);   /* stopping would be gentle */
                if(canClear&&(c.commit===node||!comfy))c.commit=node;
                else if(canStop){c.commit=null;stop=why='amber';}else c.commit=node;}}
            else if(k&&k.legs&&k.legs.length>=3||k&&k.kind==='ring'){// yield to anyone already crossing near our way in
              const P0=this.pose(e,c.dir,this.endS(e,c.dir),this.laneOff(e,c.lane));
              if(!c.siren)for(const o of inJunction.get(node)||[]){if(Math.hypot(o.x-P0.x,o.z-P0.z)<(k.kind==='ring'?11:8)){stop=why='yield';c.blocker=o;break;}}
              vmax=Math.min(vmax,Math.sqrt(16+2*2.4*Math.max(0,stopGap)));}
            // never block the junction: no room on the road out = wait at the line
            const a=tracks.get(this.key(c.next.e,c.next.dir,c.next.lane)),p2=this.startS(c.next.e,c.next.dir)*c.next.dir;
            let full=null;if(a)for(let i=0;i<a.length;i++){const q=a[i];if(q.c!==c&&q.p>p2-4&&q.p<p2+c.len+3&&q.c.v<1.5){full=q;break;}}if(full){stop=why='box';c.blocker=full.c;}
            else if(c.commit!==node||stopGap>1){// room for this car AND every car already in the junction heading for the same lane (dense traffic)
              const nx=c.next,inJ=inJunction.get(node);let need=0;
              if(inJ)for(let i=0;i<inJ.length;i++){const o=inJ[i];if(o!==c&&o.path&&o.path.to.e===nx.e&&o.path.to.dir===nx.dir&&o.path.to.lane===nx.lane)need=need+o.len+IDM.s0;}
              need=need+c.len+IDM.s0;
              let q=null;if(a)for(let i=0;i<a.length;i++){const w=a[i];if(w.c!==c&&!w.c.path&&w.p>p2-.5){q=w;break;}}
              if(q&&q.c.v<3&&q.p-q.c.len/2-p2<need){stop=why='box';c.blocker=q.c;}}
            if(why==='box'){c.boxT=(c.boxT||0)+dt;if(c.boxT>6&&stopGap>0&&!c.path){c.boxT=0;const nx=this.choose(c);if(nx&&!this.backedUp(nx.e,nx.dir,c))c.next=nx;}}else c.boxT=0;
            if(stop)ob(stopGap,0,why);}}
        // delivery van: double-park mid-block in the kerb lane, hazards on, unload
        if(c.kind==='delivery'){if(c.dropE!==e){c.dropE=e;const L=e.s1-e.s0;c.dropS=(L>40&&c.lane===e.t.lanes-1&&this.R()<.45)?this.startS(e,c.dir)+c.dir*L*(.35+this.R()*.3):null;c.unload=0;}
          if(c.dropS!=null){const g=(c.dropS-c.s)*c.dir;if(g>-1.5&&!(c.unload>15+((c.id*7)%10))){ob(g+IDM.s0,0,'deliver');if(g<2&&c.v<.4){c.hazard=true;c.unload+=dt;}}else{c.dropS=null;c.hazard=false;}}}
        // bus stop
        if(c.kind==='bus'){const b=this.stopOn.get(this.stopKey(e,c.dir));if(b&&c.served!==b.id){const g=(b.s-c.s)*c.dir-c.len/2;
          if(g>-2){ob(g,0,'busstop');if(g<IDM.s0+1.5&&c.v<.4){c.dwell+=dt;if(c.dwell>9){c.served=b.id;c.dwell=0;}}}}}}
      // a driver who just hit someone (health.js) stops where he is, hazards on, for hitStop seconds
      if(c.hitStop>0){c.hitStop-=dt;ob(.05,0,'hit');c.hazard=true;if(c.hitStop<=0&&c.kind!=='delivery')c.hazard=false;}
      // someone stuck behind his standing car wants to come over into this lane: the next driver who can stop gently holds back for him
      if(!c.path)for(let i=0;i<askers.length;i++){const q=askers[i],k=q.ask;if(!k||q===c||k.e!==c.e||k.dir!==c.dir||k.lane!==c.lane)continue;const g=q.s*q.dir-q.len/2-.5-p-c.len/2;
        if(g>.5&&g<40&&(c.v<1||g>c.v*c.v/6))ob(g+IDM.s0*.6,0,'letin');}
      if(c.ask&&(c.roundTo||c.round)&&!c.path){const L=leaderIn(this.key(c.ask.e,c.ask.dir,c.ask.lane),p);if(L&&L.c!==c)ob(L.p-p-(L.c.len+c.len)/2,L.c.v,'lead',L.c);}   // and he minds the car in front over there
      // him, his car
      const NB=this.nearBlocks(c.x,c.z,NBL),NP=this.nearPeds(c.x,c.z,NPL);
      for(let i=0;i<NB.length;i++){const b=NB[i];if(b.car){if(Math.abs(b.x-c.x)>46||Math.abs(b.z-c.z)>46)continue;const m=this.seen(c,b);   // his car: its real place and size
          if(m.f>0&&m.f<45&&Math.abs(m.l-(c.round||0)+(c.shift||0))<m.ext+this.halfW(c)+.1)ob(m.f-c.len/2-m.hl-(b.still&&!c.roundTo?3.5:-.9),0,'blocker');continue;}
        const dx=b.x-c.x,dz=b.z-c.z,f=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw),l=dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw);
        // someone on foot (walk): seen from the kerb edge, not only once dead ahead, and stopped for a body-length short (owner,
        // 2026-12-18: dense traffic was knocking him down at junctions he crossed)
        const side=(b.r||1)+(b.walk?2.1:1.1);if(f>0&&f<40&&Math.abs(l)<side)ob(f-c.len/2-(b.r||1)-(b.walk?1.5:0),0,'blocker');}
      this.goRound(c,dt,NB);
      // people on foot in the lane ahead (the crowd crossing): stop well short of them
      for(let i=0;i<NP.length;i++){const b=NP[i],dx=b.x-c.x,dz=b.z-c.z,f=dx*Math.sin(c.yaw)+dz*Math.cos(c.yaw),l=dx*Math.cos(c.yaw)-dz*Math.sin(c.yaw);
        if(f>0&&f<28&&Math.abs(l)<1.5)ob(f-c.len/2-1.4,0,'ped');}
      // IDM
      const v=c.v,v0=Math.max(.5,c.roundTo||c.round?Math.min(vmax,4.5):vmax),T=c.T;let acc=IDM.a*(1-Math.pow(v/v0,4));
      c.why='free';for(let i=0;i<nOb;i++){const o=OB[i],gap0=o[0],vl=o[1],why=o[2],who=o[3];const gap=Math.max(.1,gap0),ss=IDM.s0+Math.max(0,v*T+v*(v-vl)/(2*Math.sqrt(IDM.a*IDM.b))),a2=IDM.a*(1-Math.pow(v/v0,4)-(ss/gap)*(ss/gap));if(a2<acc){acc=a2;c.why=why;if(who)c.blocker=who;}}
      acc=Math.max(-9,acc);c.acc=acc;c.v=Math.max(0,v+acc*dt);c.stuckT=c.v<.3&&c.why!=='hit'&&c.why!=='red'&&c.why!=='amber'&&c.why!=='busstop'&&c.why!=='deliver'?(c.stuckT||0)+dt:0;c.brake=acc<-.8||(c.v<.4&&nOb>0);
      this.laneChange(c,tracks,dt);this.honk(c,dt);
      let ds=c.v*dt;
      // move along the edge, then the junction curve, then the next edge
      for(let guard=0;ds>0&&guard<4;guard++){
        if(c.path){c.path.u+=ds;ds=0;if(c.path.u>=c.path.L){const over=c.path.u-c.path.L,to=c.path.to;c.e=to.e;c.dir=to.dir;c.lane=to.lane;c.s=this.startS(to.e,to.dir)+over*to.dir;c.path=null;c.next=null;c.commit=null;}}
        else{const rem=(this.endS(c.e,c.dir)-c.s)*c.dir;if(ds<rem){c.s+=ds*c.dir;ds=0;}else{ds-=Math.max(0,rem);c.s=this.endS(c.e,c.dir);const nx=c.next||this.choose(c);c.path=this.pathFor(c,nx);}}}
      this.place(c);}
    // keep it full around him; drop what's far behind
    if(this.focus){const [fx,fz]=this.focus,R2=(this.radius*1.25)**2;this.cars=this.cars.filter(c=>c.keep||(c.x-fx)**2+(c.z-fz)**2<R2);
      this.spawnT=(this.spawnT||0)-dt;if(this.job&&this.fillMore(this.job,40))this.job=null;if(this.spawnT<=0){this.spawnT=.5;if(!this.job)this.fill(false);
        // a car held still 2 min+ (over two light cycles) well away from him is taken off quietly (GTA does the same), so no jam can lock the map
        for(let i=this.cars.length-1;i>=0;i--){const c=this.cars[i];if(c.stuckT>120&&(c.x-fx)**2+(c.z-fz)**2>70*70){this.cars.splice(i,1);this.cleared=(this.cleared||0)+1;}}
        const want=this.target();if(this.cars.length>want*1.08){let n=Math.max(1,Math.ceil((this.cars.length-want)/40));   // thin out in proportion (dense traffic)
          while(n-->0){const far=this.cars.findIndex(c=>!c.path&&!c.siren&&!c.keep&&(c.x-fx)**2+(c.z-fz)**2>(this.radius*.7)**2);if(far<0)break;this.cars.splice(far,1);}}}
      this.parkT=(this.parkT||0)-dt;if(this.parkT<=0){this.parkT=2;this.parkAround();}}}
  // MOBIL-style: move over when the lane next door is clearly better and safe for whoever is behind there
  laneChange(c,tracks,dt){if(c.shift){const k=Math.min(1,dt/(c.shiftLeft||SHIFT_T));c.shiftV=c.shift*k/Math.max(dt,1e-3);c.shift-=c.shift*k;c.shiftLeft=Math.max(.01,(c.shiftLeft||SHIFT_T)-dt);
      if(Math.abs(c.shift)<.03){c.shift=0;c.shiftV=0;c.blink=0;}return;}
    c.lcT=(c.lcT||0)-dt;if(c.path||c.next||c.kind==='bus'||c.lcT>0)return;const e=c.e;if(e.t.lanes<2)return;c.lcT=1.2+this.R()*1.5;
    const rem=(this.endS(e,c.dir)-c.s)*c.dir;if(rem<50)return;
    const p=c.s*c.dir,here=tracks.get(this.key(e,c.dir,c.lane))||[],ahead=here.find(q=>q.p>p+.01);if(!ahead)return;
    const gapA=ahead.p-p-(ahead.c.len+c.len)/2,want=e.t.speed*c.f;if(gapA>35||ahead.c.v>want*.8||c.v<2)return;   // only when stuck behind someone slow
    for(const lane of [c.lane-1,c.lane+1]){if(lane<0||lane>=e.t.lanes)continue;const a=tracks.get(this.key(e,c.dir,lane))||[];
      const front=a.find(q=>q.p>p),back=[...a].reverse().find(q=>q.p<=p);
      const gf=front?front.p-p-(front.c.len+c.len)/2:1e9,gb=back?p-back.p-(back.c.len+c.len)/2:1e9;
      if(gf<Math.max(12,gapA+8)||(front&&front.c.v<ahead.c.v+1.5&&gf<40))continue;          // no better
      if(gb<Math.max(6,(back?back.c.v:0)*1.1+2))continue;                                    // the car behind there would have to brake hard
      const dl=this.laneOff(e,c.lane)-this.laneOff(e,lane);if(this.blockers.some(b=>{if(!b.car)return false;const m=this.seen(c,b);return m.f>-8&&m.f<45&&Math.abs(m.l-dl)<m.ext+this.halfW(c)+.3;}))continue;   // his car is standing there
      c.shift=this.laneOff(e,c.lane)-this.laneOff(e,lane);c.shiftLeft=SHIFT_T;c.blink=Math.sign(lane-c.lane)*c.dir;c.lane=lane;this.laneChanges=(this.laneChanges||0)+1;return;}}
  // where a standing car is, measured along c's own lane (so a bend doesn't fool it): how far ahead, how far to the left of the lane's
  // middle, and how much room it takes up sideways, crooked or not
  seen(c,b){const dx=b.x-c.x,dz=b.z-c.z,f=dx*Math.sin(c.yaw0??c.yaw)+dz*Math.cos(c.yaw0??c.yaw);let q=c,l0=0;
    if(!c.path){const A=c.e.s0,B=c.e.s1;q=this.pose(c.e,c.dir,Math.max(A,Math.min(B,c.s+f*c.dir)),this.laneOff(c.e,c.lane));}
    const a=b.yaw-q.yaw;l0=(b.x-q.x)*Math.cos(q.yaw)-(b.z-q.z)*Math.sin(q.yaw);return {f,l:l0,ext:b.hw*Math.abs(Math.cos(a))+b.hl*Math.abs(Math.sin(a)),hl:b.hl*Math.abs(Math.cos(a))+b.hw*Math.abs(Math.sin(a))};}
  halfW(c){return this.hwOf?this.hwOf(c):c.kind==='bus'?1.28:c.len>7?1.2:c.len>5?1.02:.95;}
  // a car left standing in the lane (his): after a few seconds the driver checks nobody is coming and eases round it, by as much as it
  // takes from where it really stands, on the right if there's room by the kerb, else on the left
  // Who is anywhere near this car, found by small loops of their own over plain numbers. Asked of every person and every standing thing for every car inside step(), it was a quarter of all the
  // throwaway memory in the game, and each clean-up of that is a hitch (2026-12-27). Only who can't matter is left out: the tests on the ones it gives back are the same as ever.
  packNear(){const P=this.peds,B=this.blockers;if(!this._pp||this._pp.length<P.length*2)this._pp=new Float64Array(P.length*2+64);if(!this._bp||this._bp.length<B.length*3)this._bp=new Float64Array(B.length*3+48);
    const p=this._pp,q=this._bp;for(let i=0;i<P.length;i++){p[i*2]=P[i].x;p[i*2+1]=P[i].z;}for(let i=0;i<B.length;i++){const b=B[i];q[i*3]=b.x;q[i*3+1]=b.z;q[i*3+2]=b.car?46:40+(b.r||1)+(b.walk?2.1:1.1);}}
  nearPeds(x,z,out){const p=this._pp,n=this.peds.length;let k=0;for(let i=0;i<n;i++){const dx=p[i*2]-x,dz=p[i*2+1]-z;if(dx*dx+dz*dz<=900)out[k++]=this.peds[i];}out.length=k;return out;}
  nearBlocks(x,z,out){const q=this._bp,n=this.blockers.length;let k=0;for(let i=0;i<n;i++){const r=q[i*3+2],dx=q[i*3]-x,dz=q[i*3+1]-z;if(dx<=r&&dx>=-r&&dz<=r&&dz>=-r)out[k++]=this.blockers[i];}out.length=k;return out;}
  goRound(c,dt,near=this.blockers){const w=this.halfW(c);let b=null,k=null;const mid=c.roundTo||Math.abs(c.round||0)>.3;   // mid-pass: finish it, whatever he does
    if(!c.path)for(let i=0;i<near.length;i++){const q=near[i];if(!q.car||!(q.still||mid)||Math.abs(q.x-c.x)>24||Math.abs(q.z-c.z)>24)continue;const m=this.seen(c,q);
        if(m.f>-(c.len/2+m.hl+1)&&m.f<c.len/2+m.hl+10&&(c.roundTo||Math.abs(m.l-(c.round||0)+(c.shift||0))<m.ext+w+.1)){b=q;k=m;break;}}
    const was=c.round||0;
    if(!b){c.waitT=0;c.roundTo=0;if(Math.abs(was)<.7||c.path)c.ask=null;   // still half over there: they go on holding back until he's home
      if(was){const d=dt*(.15+c.v*.3);c.round=Math.abs(was)<=d?0:was-Math.sign(was)*d;}}
    else{if(!c.roundTo)c.tight=(c.waitT||0)>12;const need=k.ext+w+(c.tight?.25:.4)+(c.len>7?.2:0),   // a long truck swings its corners wider; boxed in for a while (his car across both lanes): he squeezes by the kerb
        left=Math.max(0,k.l+need),right=Math.min(0,k.l-need);
      if(!c.roundTo){if(c.v<.4&&c.why==='blocker'&&!(c.hitStop>0))c.waitT=(c.waitT||0)+dt;if(!(c.waitT>4)||c.shift)return;
        const room=c.lane===c.e.t.lanes-1?Math.max(0,c.e.t.lw/2-w)+(c.tight?.65:.35):0,go=right>=-room?right:c.lane<c.e.t.lanes-1?right:left,S=Math.sign(go),sx=Math.sin(c.yaw),sz=Math.cos(c.yaw);   // the inside lane uses the lane beside it, not the oncoming side
        const ln=c.lane-S;c.ask=(S<0&&right>=-room)||ln<0||ln>=c.e.t.lanes?null:{e:c.e,dir:c.dir,lane:ln};
        if(go>0||c.ask)for(const o of this.cars){if(o===c)continue;const dx=o.x-c.x,dz=o.z-c.z,f=dx*sx+dz*sz,l=(dx*sz-dz*sx)*S,same=Math.cos(o.yaw-c.yaw)>0;if(f>-(c.len+o.len)/2-1-(same?Math.max(o.v,o.v*o.v/6+o.v*.3):0)&&f<(same?(c.len+o.len)/2+3:32)&&l>.8&&l<Math.abs(go)+2.6&&(same||!c.ask&&(o.v>.5||f<14)))return;}
        c.roundTo=go||.01;}
      else if(k.f>0){const q=(c.roundTo>0?left:right)||Math.sign(c.roundTo)*.01;if(Math.abs(q)>Math.abs(c.roundTo))c.roundTo=q;}   // never back in while he is still beside it
      const d=dt*(.2+c.v*.55),t=c.roundTo-was;c.round=was+Math.sign(t)*Math.min(Math.abs(t),d);}
    const rv=((c.round||0)-was)/Math.max(dt,1e-3);c.roundV=(c.roundV||0)+(rv-(c.roundV||0))*Math.min(1,dt*5);if(!c.round&&Math.abs(c.roundV)<.02)c.roundV=0;}   // the nose comes round smoothly (it used to snap straight, and once inward, in one frame)
  // held up for no good reason: honk (green light and the car ahead not moving, or someone standing in the road)
  honk(c,dt){const stuck=c.v<.3&&(c.why==='blocker'||c.why==='ped'||(c.why==='lead'&&c.blocker&&c.blocker.v<.3&&((c.blocker.why==='lead'&&this.greenAhead(c.blocker)&&c.blocker.blocker&&c.blocker.blocker.v>2)||c.blocker.why==='deliver')));
    c.held=stuck?(c.held||0)+dt:0;c.honkT=Math.max(0,(c.honkT||0)-dt);
    if(c.held>HONK_AFTER+(c.f-.85)*4&&!c.honkT){c.honkT=HONK_GAP+this.R()*4;this.events.push({kind:'honk',x:c.x,z:c.z,id:c.id,t:this.time,long:c.why==='blocker'});this.honks=(this.honks||0)+1;}}
  greenAhead(c){if(c.path||!c.e)return false;const node=this.endNode(c.e,c.dir);if(!this.sig[node])return false;const lg=this.legOf(node,c.e,c.dir<0);return lg>=0&&this.light(node,lg)==='g'&&this.lightLeft(node,lg)<LIGHT.G-3;}
  stats(){const moving=this.cars.filter(c=>c.v>1).length,stopped=this.cars.filter(c=>c.v<.3).length;
    return {cleared:this.cleared||0,delivering:this.cars.filter(c=>c.hazard).length,hour:this.hour,flow:flowAt(this.hour),laneChanges:this.laneChanges||0,honks:this.honks||0,cars:this.cars.length,parked:this.parked.length,moving,stopped,inJunction:this.cars.filter(c=>c.path).length,signals:Object.keys(this.sig).length,busStops:this.busStops.length,target:this.focus?this.target():0};}
}
function bbox(p){let a=[1e9,1e9,-1e9,-1e9];for(const q of p){a[0]=Math.min(a[0],q[0]);a[1]=Math.min(a[1],q[1]);a[2]=Math.max(a[2],q[0]);a[3]=Math.max(a[3],q[1]);}return a;}
