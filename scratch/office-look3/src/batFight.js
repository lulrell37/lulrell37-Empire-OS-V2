// How Batman and the family fight, each their own way (owner, 2026-12-27: "have them fight like that"; "look up how the rest of the batfamily fight and put it
// on each one too"). Rules only: what they pick, what the men do about it. The bodies are batPose.js. combatSim.js calls these for the seven when they stand
// beside him in Gotham (side 0) and for nobody else; every other fight goes by the rules it had. Nobody bleeds: a man goes down and stays down.
//   Batman      straight from one man to the next; blocks, elbows, knees, takes hold and throws
//   Nightwing   two sticks, fast strings, flips and spinning kicks, never still
//   Batgirl     sees the blow before it comes, an inch out of its way, one or two exact ones back
//   Robin       leaps for the head, spins for the legs
//   Selina      the whip for the feet and for what he is holding, claws and heels, then gone
//   Batwoman    a tight guard, straight combinations, a takedown
//   Huntress    the crossbow from away, the staff up close
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,wrap=a=>{a=(a+PI)%(2*PI);return (a<0?a+2*PI:a)-PI;},hyp=Math.hypot;
const FISTS=[['b1',5,0,1.8],['b2',3,0,1.8],['bk',2,.6,2]];   // what a man has left when the whip has had his bat
let MV=null;   // combatSim's MOVES, handed over by join()
// a move that is posed (batPose.js) over one still picture of a clip. L seconds long
const P=(L,o={})=>({seq:[['Idle_Loop',Math.min(L,2.5),1],...(L>2.5?[['Idle_Loop',2.5,2.5/(L-2.5)]]:[])],posed:1,base:['PunchKick_Enter',.6],open:L,...o});
const blow=(L,hit,o)=>P(L,{hit,arc:1.2,go:.7,gap:.22,fam:1,dmg:1,poise:26,...o});
const down=(L,lay,o={})=>P(L,{low:[lay,L-.75],fam:1,...o});
export const FAM_MOVES={
  // ---- what the men do about it
  rHead:P(.62,{psh:[.42,.3]}),rGut:P(.7,{psh:[.3,.25]}),rSpin:P(.95,{psh:[.6,.45]}),rBuckle:P(.95,{psh:[.45,.4]}),rBlocked:P(.55,{psh:[.28,.2]}),rYank:P(.8,{psh:[-.9,.4]}),
  rFly:down(3.4,.35,{psh:[1.9,.62]}),rTrip:down(3.2,.3,{psh:[.25,.4]}),rTripW:down(3.2,.3,{psh:[-1.0,.5]}),rDrop:down(3.8,.55,{psh:[.12,.3]}),rWall:down(3.8,.3),
  // ---- Batman
  bx:blow(.60,[.16,.30],{react:'rHead',dmg:1.0,go:1.0,gap:.14}),bh:blow(.58,[.17,.32],{react:'rSpin',dmg:1.05}),be:blow(.54,[.15,.28],{react:'rBuckle',dmg:1.15,gap:.04}),bf:blow(.66,[.20,.33],{react:'rSpin',dmg:.95,arc:1.8,go:1.5,gap:.10}),
  bc:blow(.92,[.15,.28],{more:[[.46,.62]],react:['rGut','rFly'],dmg:.85,gap:.12}),bm:blow(.80,[.30,.46],{react:'rFly',dmg:1.2,go:1.2,gap:.34,heavy:1}),
  bGuard:P(.46,{fam:1}),
  gk:P(1.75,{fam:1,pair:'vk'}),ga:P(1.70,{fam:1,pair:'va'}),gs:P(2.05,{fam:1,pair:'vs'}),gw:P(1.45,{fam:1,pair:'vw'}),
  vk:down(3.9,1.35),va:down(3.8,1.0),vs:down(4.0,.75),vw:down(3.7,.95),vt:down(4.0,.62),
  // ---- Nightwing
  ns:blow(1.12,[.11,.21],{more:[[.29,.39],[.48,.58],[.76,.90]],react:['rGut','rHead','rSpin','rFly'],dmg:.42,gap:.36,go:1.1}),nk:blow(.98,[.47,.60],{react:'rFly',dmg:1.25,go:1.2,gap:.26,heavy:1,safe:[.1,.5]}),
  nf:blow(1.02,[.62,.76],{react:'rDrop',dmg:1.25,go:2.9,gap:.34,heavy:1,safe:[.08,.55]}),nw:blow(.86,[.30,.50],{react:'rTrip',dmg:.75,go:.6,gap:.42,arc:3.2}),nb:P(.84,{fam:1,go:-2.7,safe:[.02,.7],open:.8}),
  // ---- Batgirl
  cs:P(.40,{fam:1,safe:[0,.36],open:.30}),c1:blow(.52,[.10,.22],{react:'rDrop',dmg:2.7,go:.6,gap:.14}),c2:blow(.72,[.10,.20],{more:[[.34,.46]],react:['rGut','rDrop'],dmg:1.35,gap:.14}),ck:blow(.66,[.18,.32],{react:'rTrip',dmg:1.5,gap:.34}),
  // ---- Robin
  rl:blow(.98,[.52,.66],{react:'rDrop',dmg:1.35,go:2.7,gap:.26,heavy:1,safe:[.12,.45]}),rs:blow(.78,[.26,.46],{react:'rTrip',dmg:.85,go:.8,gap:.36,arc:3.2}),rk:blow(.98,[.40,.56],{react:'rFly',dmg:1.15,go:2.9,gap:.14,heavy:1,safe:[.12,.42]}),
  rq:blow(.80,[.10,.20],{more:[[.27,.37],[.48,.60]],react:['rGut','rHead','rSpin'],dmg:.5,gap:.34}),rb:P(.84,{fam:1,go:-2.3,safe:[.02,.66],open:.78}),
  // ---- Selina
  wt:P(1.10,{fam:1,whip:.44,pull:.68,react:'rTripW',dmg:.7}),wd:P(1.05,{fam:1,whip:.40,pull:.64,react:'rYank',dmg:.35}),
  wc:blow(.86,[.12,.24],{more:[[.34,.46],[.56,.68]],react:['rHead','rGut','rSpin'],dmg:.95,go:1.3,gap:-.06}),wk:blow(.90,[.38,.54],{react:'rFly',dmg:1.4,go:1.2,gap:.08,heavy:1}),wb:P(.84,{fam:1,go:-2.7,safe:[.02,.7],open:.78}),
  // ---- Batwoman
  k2:null,kw:blow(.62,[.10,.20],{more:[[.29,.40]],react:['rHead','rHead'],dmg:.72,gap:.15}),k3:blow(.96,[.10,.20],{more:[[.29,.39],[.56,.70]],react:['rHead','rGut','rFly'],dmg:.62,gap:.09}),kb:blow(.78,[.12,.24],{more:[[.40,.54]],react:['rGut','rDrop'],dmg:.9,gap:.12}),
  kg:P(.42,{fam:1}),gt:P(1.95,{fam:1,pair:'vt'}),
  // ---- Huntress
  hx:P(1.25,{fam:1,shoot:.46,power:26,react:'rSpin',dmg:1.35,open:1.2}),ht:blow(.66,[.18,.30],{react:'rGut',dmg:.95,gap:1.45}),ho:blow(.80,[.30,.44],{react:'rDrop',dmg:1.25,gap:1.12,heavy:1}),hw:blow(.82,[.28,.46],{react:'rTrip',dmg:.85,gap:.62,arc:1.8}),
  h2:null,hh:blow(.94,[.18,.30],{more:[[.52,.66]],react:['rHead','rSpin'],dmg:.72,gap:.52})};
delete FAM_MOVES.k2;delete FAM_MOVES.h2;
// two bodies in one hold. vp = where the man is, from the one who has hold of him: [when, to his left, in front, turned (0 = his back to him, PI = face to face)];
// dm = [when, how hard]; rel = let go; turn = swings him round to where he is thrown; fly = [metres, seconds]
export const PAIR={
  gk:{vic:'vk',vp:[[0,0,.80,PI],[.22,0,.62,PI],[1.0,0,.60,PI],[1.25,-.36,.88,PI-.7],[1.45,-.88,1.12,PI-1.45]],dm:[[.46,.8],[.86,.9],[1.42,.35]],slam:1.42,rel:1.6},
  ga:{vic:'va',vp:[[0,0,.95,PI],[.20,0,.72,PI],[.42,.02,.42,PI],[.70,0,.30,PI],[.86,0,-.42,PI],[1.02,0,-1.16,PI],[1.7,0,-1.26,PI]],dm:[[1.0,1.7]],slam:1.0,rel:1.08},
  gs:{vic:'vs',vp:[[0,0,.85,PI],[.22,0,.60,PI],[.50,0,.56,PI],[.80,0,.66,PI],[2.0,0,.66,PI]],dm:[[.78,1.3],[1.30,.8]],slam:.78,rel:1.4},
  gw:{vic:'vw',vp:[[0,0,.85,PI],[.22,0,.62,PI],[.74,0,.70,PI],[.86,0,.85,PI]],dm:[[1.05,.55]],rel:.80,turn:[.24,.78],fly:[3.0,.62]},
  gt:{vic:'vt',vp:[[0,0,1.0,PI],[.24,0,.52,PI],[.44,0,.55,PI],[.66,0,.72,PI],[1.9,0,.78,PI]],dm:[[.64,1.1],[1.10,.8],[1.42,.8]],slam:.64,rel:1.5}};
// what each picks: [move, how often, from, to metres (middle to middle)]
export const STYLE={
  batman:{near:1.15,rest:[.02,.14],chase:1.3,guard:['bGuard',.62,'ga'],moves:[['bx',4,0,1.9],['bh',3,0,1.8],['be',4,0,1.45],['bc',3,0,1.6],['bm',2,.9,2.2],['gk',3,0,1.7],['gs',3,0,1.7],['gw',4,0,1.7]]},
  nightwing:{near:1.4,rest:[.05,.35],chase:1.35,lively:1,dodge:['nb',.45],moves:[['ns',5,0,1.9],['nk',4,0,2.1],['nf',4,2.0,4.2],['nw',3,0,1.7]]},
  batgirl:{soft:.62,near:1.5,rest:[.35,.9],chase:1.2,dodge:['cs',.88,'c1'],moves:[['c1',3,0,1.8],['c2',3,0,1.8],['ck',2,0,1.8]]},
  robin:{near:1.35,rest:[.05,.3],chase:1.4,lively:1,dodge:['rb',.5],moves:[['rl',5,1.6,4.0],['rs',4,0,1.7],['rk',3,1.3,3.0],['rq',4,0,1.7]]},
  selina:{near:3.1,far:4.4,rest:[.1,.4],chase:1.3,dodge:['wb',.75],away:'wb',moves:[['wt',5,2.2,4.8],['wd',9,2.0,4.8],['wc',4,0,1.9],['wk',4,0,2.0]]},
  batwoman:{soft:.78,near:1.25,rest:[.1,.45],chase:1.2,guard:['kg',.6,'kb'],moves:[['kw',4,0,1.9],['k3',5,0,1.8],['kb',3,0,1.7],['gt',3,0,1.8]]},
  huntress:{near:5.5,far:11,rest:[.2,.7],chase:1.1,close:2.7,moves:[['hx',7,3.0,16],['ht',3,1.35,2.5],['ho',3,1.05,2.2],['hw',3,0,2.1],['hh',4,0,2.0]]}};
export function join(MOVES,ALLIES){MV=MOVES;Object.assign(MOVES,FAM_MOVES);for(const k in STYLE)ALLIES[k]={...ALLIES[k],style:k,dmg:(ALLIES[k].dmg||32)*(STYLE[k].soft||1),...(k==='batman'?{crowd:3}:{}),...(k==='huntress'?{reach:1.75}:{}),keep:null,moves:STYLE[k].moves.map(q=>[...q])};}
export const styled=f=>f.side===0&&f.F&&f.F.style?STYLE[f.F.style]:null;
const man=e=>e.side===1&&!e.boss&&(e.scale||1)<1.25;
const free=e=>e.hp>0&&!e.low&&!e.pair;
export const canHold=e=>man(e)&&free(e)&&(e.scale||1)<1.16&&!(e.m&&FAM_MOVES[e.m]&&FAM_MOVES[e.m].low);
// ---- a blow of theirs has landed on a man: he does not shrug it off
export function react(Q,a,b,m){const S=styled(a);if(!S||!m.react||!man(b))return false;const k=Array.isArray(m.react)?m.react[a.hitN||0]:m.react;Q.stop(b,k);b.yaw=Math.atan2(a.x-b.x,a.z-b.z);shove(b,a,FAM_MOVES[k].psh);return true;}
// ---- and when it was the last one he needed: he goes the way he was sent, and stays there
export function last(a,b,m){if(!styled(a)||!m.react||!man(b))return;const k0=Array.isArray(m.react)?m.react[a.hitN||0]:m.react,k=FAM_MOVES[k0].low?k0:k0==='rGut'?'rDrop':'rFly';b.lay=k;b.yaw=Math.atan2(a.x-b.x,a.z-b.z);shove(b,a,k==='rFly'&&k0!=='rFly'?[.9,.6]:FAM_MOVES[k].psh);}
const shove=(b,a,p)=>{if(!p)return;const d=hyp(b.x-a.x,b.z-a.z)||1;b.psh={x:(b.x-a.x)/d,z:(b.z-a.z)/d,D:p[0],T:p[1],t:-.045};};
// ---- a blow has come at one of them. A guard met it, or it goes on
export function meet(Q,a,b,m,back){const S=styled(b);if(!S)return null;if(b.pair)return b.pair.v===a?'miss':null;if(!S.guard||m.ring||back>1.9||b.m&&!(MV[b.m].hit&&b.t>MV[b.m].hit[1]))return null;if(Q.rnd()>S.guard[1])return null;
  b.yaw=Math.atan2(a.x-b.x,a.z-b.z);Q.go(b,S.guard[0]);b.tgt=a;Q.say('block',{f:b,by:a});if(man(a)){a.m=null;Q.stop(a,'rBlocked');shove(a,b,FAM_MOVES.rBlocked.psh);b.next={k:S.guard[2],v:a};}return 'block';}
function hurt(Q,a,v,k){if(v.hp<=0){Q.say('hit',{f:v,by:a,d:0,heavy:1});return;}const d=a.dmg*k*(.94+Q.rnd()*.12);v.hp=Math.max(0,v.hp-d);v.calm=4;Q.say('hit',{f:v,by:a,d:Math.round(d),heavy:1});if(v.hp<=0){const t=v.t,L=v.m;v.lay=L;v.lock=null;Q.go(v,'die');v.t=t;for(const f of Q.f)if(f.lock===v)f.lock=null;Q.say('fall',{f:v,by:a});}}
// ---- taking hold of him
function begin(Q,f,k,T){const to=Math.atan2(T.x-f.x,T.z-f.z);f.tgt=f.aim=T;f.aimM=k;f.yaw=to;const m=MV[k];if(!m.pair){Q.go(f,k,to);return true;}
  if(!canHold(T))return false;const G=PAIR[k];T.m=null;Q.stop(T,G.vic);T.pair={by:f};Q.go(f,k,to);f.pair={v:T,k,x:T.x,z:T.z,yaw:T.yaw,y0:to,y1:to};
  if(G.turn){const y=aim(Q,f,T);f.pair.y1=to+wrap(y-to);if(Math.abs(wrap(y-to))<.9)f.pair.y1=to+(wrap(y-to)<0?-1:1)*(2*PI-Math.abs(wrap(y-to)));}return true;}
// where to throw him: a wall two steps off, or another of them
function aim(Q,f,T){let best=null;for(let i=0;i<12;i++){const a=f.yaw+i*PI/6;let w=9;for(let d=1.1;d<4.2;d+=.3)if(!Q.open(f.x+Math.sin(a)*d,f.z+Math.cos(a)*d,T)){w=d;break;}if(w<1.7||w>3.8)continue;const s=Math.abs(w-2.5);if(!best||s<best[1])best=[a,s];}if(best)return best[0];
  let o=null,D=6;for(const e of Q.alive(1))if(e!==T&&free(e)){const d=Q.dist(e,f);if(d>1.2&&d<D){D=d;o=e;}}if(o)return Math.atan2(o.x-f.x,o.z-f.z);const h=Q.hero;return h?Math.atan2(f.x-h.x,f.z-h.z):f.yaw+2.4;}
const at=(K,t)=>{let i=0;while(i<K.length-2&&t>K[i+1][0])i++;const a=K[i],b=K[i+1]||a,s=cl((t-a[0])/((b[0]-a[0])||1),0,1),e=s*s*(3-2*s);return [1,2,3].map(j=>a[j]+(b[j]-a[j])*e);};
function let_go(Q,f,ok){const p=f.pair;f.pair=null;if(!p)return;const v=p.v;v.pair=null;if(!ok&&v.hp>0){v.m=null;Q.stop(v,'rGut');}}
// ---- every step: holds kept together, men still travelling from what hit them, who is lying down
export function famStep(Q,dt){
  // nobody stands on a man who is lying there: they step round him
  for(const l of Q.f){const D=l.side===1&&(l.low||l.m==='die'&&l.lay&&l.t>.6);if(!D)continue;const sn=Math.sin(l.yaw),cs=Math.cos(l.yaw);for(const f of Q.f){if(f===l||f.hero||f.hp<=0||f.low||f.pair||f.psh)continue;const x=f.x-l.x,z=f.z-l.z,u=cl(x*sn+z*cs,-.8,.85),px=x-u*sn,pz=z-u*cs,d=hyp(px,pz);if(d>.42)continue;const k=Math.min(.42-d,1.5*dt)/(d||1);Q.move(f,d?px*k:cs*k,d?pz*k:-sn*k);}}
  for(const f of Q.f){
    const M=f.m==='die'&&f.lay?MV[f.lay]:f.m&&MV[f.m];f.low=!!(M&&M.low&&f.hp>0&&f.t>M.low[0]&&f.t<M.low[1]);
    const p=f.pair;if(p&&p.v){const G=PAIR[p.k],v=p.v;if(f.m!==p.k||f.hp<=0){let_go(Q,f,false);continue;}const t=f.t,t0=t-dt;v.t=t;
      if(G.turn){const s=cl((t-G.turn[0])/(G.turn[1]-G.turn[0]),0,1),e=s*s*(3-2*s);f.yaw=wrap(p.y0+(p.y1-p.y0)*e);f.dir=f.yaw;}
      const [sx,fz,ry]=at(G.vp,t),s=f.scale||1,sn=Math.sin(f.yaw),cs=Math.cos(f.yaw);let X=f.x+(cs*sx+sn*fz)*s,Z=f.z+(-sn*sx+cs*fz)*s;const w=cl(t/.2,0,1),e=w*w*(3-2*w);X=p.x+(X-p.x)*e;Z=p.z+(Z-p.z)*e;const ox=X-v.x,oz=Z-v.z;Q.move(v,ox,oz);const mx=X-v.x,mz=Z-v.z;if(hyp(mx,mz)>.05)Q.move(f,-mx,-mz);   // no room for him there: the one who has him gives way
      v.yaw=wrap(p.yaw+wrap(f.yaw+ry-p.yaw)*e);
      for(const [q,k] of G.dm)if(t>=q&&t0<q)hurt(Q,f,v,k);if(G.slam&&t>=G.slam&&t0<G.slam)Q.say('thud',{f:v,by:f});
      if(t>=G.rel){let_go(Q,f,true);if(G.fly){const a=f.yaw;v.psh={x:Math.sin(a),z:Math.cos(a),D:G.fly[0],T:G.fly[1],t:0,by:f,hard:1};}for(const [q,k] of G.dm)if(q>t)f.late=[...(f.late||[]),{v,t:q-t,k}];}}
    if(f.late){f.late=f.late.filter(q=>{if((q.t-=dt)>0)return true;if(q.v.m&&!q.v.walled)hurt(Q,f,q.v,q.k);return false;});if(!f.late.length)f.late=null;}
    const h=f.psh;if(h){const e=x=>1-(1-x)*(1-x),a=e(cl(h.t/h.T,0,1));h.t+=dt;const d=(e(cl(h.t/h.T,0,1))-a)*h.D,x=f.x,z=f.z;Q.move(f,h.x*d,h.z*d);const got=(f.x-x)*h.x+(f.z-z)*h.z;
      if(h.hard){if(Math.abs(d)>.01&&got<d*.5){f.psh=null;f.walled=1;Q.say('thud',{f,by:h.by,wall:1});hurt(Q,h.by,f,.9);if(f.hp>0){Q.go(f,'rWall');}else{f.lay='rWall';f.t=0;}f.yaw=Math.atan2(-h.x,-h.z);continue;}
        for(const o of Q.f)if(o!==f&&o!==h.by&&man(o)&&free(o)&&Q.dist(o,f)<.85&&!(h.seen||(h.seen=[])).includes(o.id)){h.seen.push(o.id);h.by.hitN=0;hurt(Q,h.by,o,.45);if(o.hp>0){o.m=null;Q.stop(o,'rFly');}else o.lay='rFly';o.yaw=Math.atan2(-h.x,-h.z);o.psh={x:h.x,z:h.z,D:1.2,T:.6,t:0};}}
      if(h.t>=h.T)f.psh=null;}
    if(!f.m)f.walled=0;
    // the whip: out to his feet, or to what is in his hand, and back
    const W=f.m&&MV[f.m];if(W&&W.whip&&f.side===0){const T=f.tgt;if(T&&f.t>=W.pull&&f.t-dt<W.pull&&T.hp>0&&Q.dist(f,T)<5.6&&free(T)&&!(T.m&&MV[T.m].safe&&T.t<MV[T.m].safe[1])){f.hitN=0;if(f.m==='wd'&&man(T)){T.disarmed=1;T.F={...T.F,moves:FISTS,near:1.35,keep:null};T.w={...T.w,reach:1.4};Q.say('disarm',{f:T,by:f});}Q.strike(f,T,{dmg:W.dmg,poise:30,react:W.react});}}}}
// ---- what one of them does next. He has seen T; true = decided
export function famThink(Q,f,T0,D0,to0,dt){const S=styled(f);if(!S)return false;const A=f.ai,L=[];for(const e of Q.alive(1))if(!e.low&&!e.pair&&(e.ai.st!=='idle'||e===T0)){const d=Q.dist(f,e);if(d<f.F.see*1.7)L.push([e,d-(e.m&&MV[e.m].dmg&&e.tgt===f?.7:0)+(e===f.was&&S===STYLE.batman?.45:0),d]);}
  if(!L.length){f.idleT=(f.idleT||0)+dt;Q.turn(f,to0,dt*4);if(D0>3)Q.walkTo(f,T0.x,T0.z,dt,.7);return true;}L.sort((a,b)=>a[1]-b[1]);let [T,,D]=L[0];
  // one of them swinging at him: seen in time, or not
  const q=S.dodge;if(q)for(const [e,,d] of L){const M=e.m&&MV[e.m];if(!M||!M.hit||e.tgt!==f)continue;const left=M.hit[0]-e.t;if(left<.22&&left>.03&&d<(e.w.reach+.5)*(e.scale||1)&&f.saw!==e.id+e.m+Math.round((Q.t-e.t)*20)){f.saw=e.id+e.m+Math.round((Q.t-e.t)*20);if(Q.rnd()<q[1]){f.yaw=Math.atan2(e.x-f.x,e.z-f.z);f.tgt=e;Q.go(f,q[0],f.yaw);if(q[2]){f.next={k:q[2],v:e};const s=Q.rnd()<.5?1:-1;f.side_=s;f.psh={x:Math.cos(f.yaw)*s,z:-Math.sin(f.yaw)*s,D:.24,T:.2,t:0};}return true;}}}
  const go=(k,e)=>{if(!begin(Q,f,k,e))return false;f.was=e;A.t=S.rest[0]+(S.rest[1]-S.rest[0])*Q.rnd();return true;};
  if(f.next){const n=f.next;f.next=null;if(free(n.v)&&Q.dist(f,n.v)<2.1&&go(MV[n.k].pair&&!canHold(n.v)?'be':n.k,n.v))return true;}
  f.tgt=T;const to=Math.atan2(T.x-f.x,T.z-f.z),y0=f.yaw;Q.turn(f,to,dt*8);
  if(S.away&&D<2&&f.hits_>=1+Math.floor(Q.rnd()*2)){f.hits_=0;Q.go(f,S.away,to);return true;}
  if(S===STYLE.batman&&D<1.95&&A.t<=.05&&f.prev!=='bf'&&Math.abs(wrap(to-y0))>1.8&&go('bf',T)&&(f.prev='bf'))return true;   // somebody behind him: the back of the fist on the way round
  if(A.t>S.rest[1])A.t=S.rest[1];if(A.t<-.3)f.prev=null;   // never left standing for want of something new to do
  if(A.t<=0){const M=S.moves.filter(m=>D>=m[2]&&D<=m[3]*Math.max(1,(T.scale||1)*.95)&&(!MV[m[0]].pair||canHold(T))&&(m[0]!=='wd'||man(T)&&T.F.look==='batter'&&!T.disarmed)&&m[0]!==f.prev);const W=M.reduce((a,m)=>a+m[1],0);if(M.length&&W<6&&Q.rnd()>W/6)A.t=.14;   // not the only thing in reach every time: he closes in
    else if(M.length){let n=W*Q.rnd();for(const m of M){n-=m[1];if(n<=0){if(go(m[0],T)){f.prev=M.length>1?m[0]:null;if(D<2)f.hits_=(f.hits_||0)+1;return true;}}}}}
  if(f.kind==='huntress')f.bow=D>(f.bow===false?3.6:2.9);
  // his feet: in on the next man, or about him
  const near=S.near*(f.scale||1),far=S.far||near+.35;if(D>far||A.t<-.35&&D>1.15&&!S.far)Q.walkTo(f,T.x,T.z,dt,D>3?S.chase:1);else if(S.far&&D<near&&D>(S.close||1.9))Q.move(f,-Math.sin(to)*f.speed*.6*dt,-Math.cos(to)*f.speed*.6*dt);
  else if(D<near*.72)Q.move(f,-Math.sin(to)*f.speed*.4*dt,-Math.cos(to)*f.speed*.4*dt);else{if(Q.rnd()<dt*(S.lively?1.3:.35))A.side*=-1;const v=f.speed*(S.lively?.62:.34)*A.side*dt;Q.move(f,Math.cos(to)*v,-Math.sin(to)*v);}
  return true;}
