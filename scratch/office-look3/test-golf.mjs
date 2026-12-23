// node test-golf.mjs: the country club's course on the real hills (nothing overlaps, greens puttable, the lake in play) and golf's sums, no browser.
import {GolfBall,CLUBS,reach,caddie,scoreName,BR} from './src/golf.js';
import {HOLES,CLUB,RANGE,lieAt,cupOf,greenAt,sandAt,holeLen,lineGap} from './src/clubPlan.js';
import {hillY,buildHills,lakeIn} from './src/hills.js';import './src/hillsLayout.js';import {buildNet} from './src/roads.js';
let bad=0,n=0;const ok=(c,t)=>{n++;if(!c){bad++;console.log('FAIL',t);}},net=buildNet();buildHills(net);
const road=(x,z)=>Math.min(...net.edges.map(e=>{const [, ,d]=e.line.nearest(x,z);return d-e.hw;}));
// ---- the clubs
const R=Object.keys(CLUBS).filter(c=>c!=='putter').map(c=>[c,reach(c)]);console.log(R.map(([c,r])=>`${CLUBS[c].name} ${r.carry.toFixed(0)}/${r.total.toFixed(0)} m`).join(' · '));
for(let i=1;i<R.length;i++)ok(R[i][1].total<R[i-1][1].total-8,`${R[i][0]} goes shorter than ${R[i-1][0]}`);
ok(R[0][1].carry>125&&R[0][1].carry<200,'driver carry '+R[0][1].carry);ok(R.at(-1)[1].total-R.at(-1)[1].carry<6,'a sand wedge stops');
{const g={h:()=>0,lie:()=>'fairway'},a=new GolfBall(g).place(0,0);a.hit('iron7',0,1,5);a.run();const b=new GolfBall(g).place(0,0);b.hit('iron7',0,1,-5);b.run();ok(a.p[0]<-1.5&&b.p[0]>1.5&&Math.abs(a.p[0]+b.p[0])<.2,`an open and a shut face curve opposite ways ${a.p[0].toFixed(1)} ${b.p[0].toFixed(1)}`);}
// ---- putting
{const g={h:()=>0,lie:()=>'green'};for(const d of [1,3,6,10]){const b=new GolfBall(g,[0,d]).place(0,0);b.hit('putter',0,caddie(d,'green').k);b.run();ok(b.state==='in',`a straight ${d} m putt drops`);}
  const f=new GolfBall(g,[0,3]).place(0,0);f.hit('putter',0,.9);f.run();ok(f.state!=='in'&&f.p[2]>5,'hit too hard it runs over');const s=new GolfBall(g,[0,6]).place(0,0);s.hit('putter',0,caddie(3,'green').k);s.run();ok(s.state==='rest'&&s.p[2]<6,'too soft stays short');
  const t={h:x=>x*.02,lie:()=>'green'},b=new GolfBall(t,[0,6]).place(0,0);b.hit('putter',0,caddie(6,'green').k);b.run();ok(b.p[0]<-.1,'a putt breaks down the slope '+b.p[0].toFixed(2));}
{const w=new GolfBall({h:()=>0,lie:(x,z)=>z>20?'water':'fairway'}).place(0,0);w.hit('wedge',0,.8);ok(w.run().some(e=>e[0]==='splash')&&w.state==='wet','into the water is wet');}
ok(scoreName(1,3)==='Hole in one'&&scoreName(2,3)==='Birdie'&&scoreName(3,3)==='Par'&&scoreName(7,3)==='4 over','scores are called right');
// ---- the course on the ground
const C=CLUB.house,inHouse=(x,z,m)=>Math.abs(x-C.x)<C.w/2+m&&Math.abs(z-C.z)<C.d/2+m,ground={h:hillY,lie:lieAt};
for(const h of HOLES){const [tx,tz]=h.line[0],[gx,gz]=h.line.at(-1),L=holeLen(h);let lo=9,hi=-9,worst=0;
  for(let x=gx-12;x<=gx+12;x+=1)for(let z=gz-12;z<=gz+12;z+=1){if(greenAt(h,x,z)>=1)continue;const e=.5,s=Math.hypot(hillY(x+e,z)-hillY(x-e,z),hillY(x,z+e)-hillY(x,z-e));worst=Math.max(worst,s);ok(lakeIn(x,z)<-1,`green ${h.n} is dry`);ok(road(x,z)>3,`green ${h.n} is off the road`);ok(!inHouse(x,z,3),`green ${h.n} clear of the clubhouse`);}
  ok(worst<.06,`green ${h.n} can be putted, slope ${(worst*100).toFixed(1)}%`);
  let sl=0;for(let a=0;a<6.28;a+=.5)sl=Math.max(sl,Math.abs(hillY(tx+Math.cos(a)*2.5,tz+Math.sin(a)*2.5)-hillY(tx,tz)));ok(sl<.15,`tee ${h.n} is level ${sl.toFixed(2)}`);ok(lieAt(tx,tz)==='tee',`tee ${h.n} is a tee: ${lieAt(tx,tz)}`);
  ok(road(tx,tz)>4&&!inHouse(tx,tz,4)&&lakeIn(tx,tz)<-2,`tee ${h.n} stands clear`);
  for(const q of h.line)ok(q[0]>-1114&&q[0]<-910&&q[1]<-434,`hole ${h.n} is inside the hills`);
  for(const o of HOLES)if(o!==h){ok(Math.hypot(gx-o.line.at(-1)[0],gz-o.line.at(-1)[1])>28,`greens ${h.n} and ${o.n} apart`);ok(greenAt(o,tx,tz)>1.9,`tee ${h.n} off green ${o.n}`);
    for(let i=1;i<h.line.length;i++)for(let k=.15;k<=.85;k+=.05){const x=h.line[i-1][0]+(h.line[i][0]-h.line[i-1][0])*k,z=h.line[i-1][1]+(h.line[i][1]-h.line[i-1][1])*k;ok(lineGap(o,x,z)>h.fw+2,`holes ${h.n} and ${o.n} don't cross (${x.toFixed(0)},${z.toFixed(0)})`);}}
  for(const q of h.sand){ok(greenAt(h,q[0],q[1])>1.15,`sand on ${h.n} is off the green`);ok(lakeIn(q[0],q[1])<-1,`sand on ${h.n} is dry`);}
  const next=HOLES[h.n%6].line[0];ok(Math.hypot(next[0]-gx,next[1]-gz)<(h.n===6?999:40),`from green ${h.n} to the next tee is a short walk ${Math.hypot(next[0]-gx,next[1]-gz).toFixed(0)} m`);
  for(let d=0;d<7;d++){const [cx,cz]=cupOf(h,d);ok(greenAt(h,cx,cz)<.75,`cup ${h.n}/${d} well inside`);}
  // played by the caddie, aiming at each bend, then the cup: finished in par + 3
  const cup=cupOf(h,2),b=new GolfBall(ground,cup).place(tx,tz);let shots=0,aim=1,log=[];
  while(b.state!=='in'&&shots<12){let [x,,z]=b.p;const T=aim<h.line.length-1&&Math.hypot(cup[0]-x,cup[1]-z)>95?h.line[aim++]:cup,d=Math.hypot(T[0]-x,T[1]-z),lie=lieAt(x,z);
    // reads it like a player: tries a few lines and strengths, takes the one that ends nearest
    let best=null;const c=caddie(d+(hillY(T[0],T[1])-hillY(x,z))*(lie==='green'?8:.8),lie),yaw=Math.atan2(T[0]-x,T[1]-z);for(const dk of [.8,.86,.92,.96,1,1.04,1.1,1.18])for(const dy of lie==='green'?[-.12,-.08,-.05,-.025,0,.025,.05,.08,.12]:[-.03,0,.03]){const t=new GolfBall(ground,cup).place(x,z);t.hit(c.club,yaw+dy,Math.min(1,c.k*dk));t.run();const e=t.state==='in'?-1:t.state==='wet'?999:Math.hypot(t.p[0]-T[0],t.p[2]-T[1]);if(!best||e<best[0])best=[e,yaw+dy,Math.min(1,c.k*dk)];}
    b.hit(c.club,best[1],best[2]);b.run();shots++;log.push(`${c.club} ${best[0]<0?'in':best[0].toFixed(1)}`);if(b.state==='wet'){b.place(x,z);shots++;}else if(b.state!=='in')b.place(b.p[0],b.p[2]);}
  ok(b.state==='in'&&shots<=h.par+3,`hole ${h.n} can be finished: ${shots} (par ${h.par}) ${log.join(', ')}`);console.log(`${h.n} ${h.name}: par ${h.par}, ${L.toFixed(0)} m, tee ${hillY(tx,tz).toFixed(1)} → green ${hillY(gx,gz).toFixed(1)}, slope ${(worst*100).toFixed(1)}%, ${shots} shots`);}
{let wet=0;const h=HOLES[4],[a,b]=h.line;for(let k=0;k<=1;k+=.01)if(lakeIn(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k)>0)wet++;ok(wet>35,'the fifth is over the lake: '+wet+'%');}
// ---- the rest of the club
{let lo=99,hi=-99;for(let x=C.x-C.w/2;x<=C.x+C.w/2;x+=2)for(let z=C.z-C.d/2;z<=C.z+C.d/2;z+=2){const y=hillY(x,z);lo=Math.min(lo,y);hi=Math.max(hi,y);ok(road(x,z)>2,'the clubhouse is off the road');ok(lieAt(x,z)!=='green'&&sandAt(x,z)>1,'and off the course');}ok(hi-lo<.2,`the clubhouse stands level ${lo.toFixed(2)}..${hi.toFixed(2)}`);}
for(const c of CLUB.tennis){let lo=99,hi=-99;for(let x=c.x-9;x<=c.x+9;x+=2)for(let z=c.z-18;z<=c.z+18;z+=2){const y=hillY(x,z);lo=Math.min(lo,y);hi=Math.max(hi,y);ok(road(x,z)>2,'the court is off the road');}ok(hi-lo<.05,`a tennis court is flat ${lo.toFixed(2)}..${hi.toFixed(2)}`);}
for(let k=0;k<=1;k+=.1){const x=RANGE.tee[0]+(RANGE.to[0]-RANGE.tee[0])*k,z=RANGE.tee[1]+(RANGE.to[1]-RANGE.tee[1])*k;for(const h of HOLES)ok(lineGap(h,x,z)>h.fw+RANGE.w/2,`the range is clear of hole ${h.n} at ${x.toFixed(0)},${z.toFixed(0)}: ${lineGap(h,x,z).toFixed(0)}`);}
console.log(bad?bad+' FAILED':'ALL PASS','('+n+' checks)');process.exit(bad?1:0);
