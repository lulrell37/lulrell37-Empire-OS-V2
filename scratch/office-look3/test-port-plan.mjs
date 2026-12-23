// node test-port-plan.mjs: the port in numbers: nothing stands in anything else, the cranes' and tractors' round has no jumps, two loads never share a
// place, the tractors miss each other, the crossing warns before the train is on it.
import {portItems,stacks,PT,portY,PADS} from './src/portPlan.js';import {loopAt,CYCLE,HALF,trainAt,TRAIN,TOPS} from './src/portMoves.js';import {inBay} from './src/bayPlan.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const I=portItems(),B=[];for(const i of I)for(const [cx,cz,hw,hd] of i.obb||[]){const s=Math.sin(i.yaw),c=Math.cos(i.yaw);B.push({it:i,id:i.id,x:i.x+cx*c+cz*s,z:i.z-cx*s+cz*c,ux:c,uz:-s,hw,hd});}
const corners=b=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([a,d])=>[b.x+b.ux*b.hw*a-b.uz*b.hd*d,b.z+b.uz*b.hw*a+b.ux*b.hd*d]);
const hit=(a,b)=>{const A=corners(a),C=corners(b);for(const q of [a,b])for(const [x,z] of [[q.ux,q.uz],[-q.uz,q.ux]]){const p=L=>{const v=L.map(k=>k[0]*x+k[1]*z);return [Math.min(...v),Math.max(...v)];},m=p(A),n=p(C);if(m[1]<n[0]+.02||n[1]<m[0]+.02)return false;}return true;};
const ST=/^(hopper|tankcar|boxcar|loco)$/,bad=[];   // coupled wagons touch
for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length;j++)if(B[i].it!==B[j].it&&hit(B[i],B[j])&&!(/chassis|ptractor/.test(B[i].id)&&/chassis|ptractor/.test(B[j].id))&&!(ST.test(B[i].id)&&ST.test(B[j].id))&&!(B[i].id===B[j].id&&/^(factory|powerplant|portgate)$/.test(B[i].id)))bad.push(`${B[i].id}@${B[i].x|0},${B[i].z|0} ${B[j].id}@${B[j].x|0},${B[j].z|0}`);
ok(!bad.length,`${B.length} footprints clear of each other `+bad.slice(0,8).join(' | '));
ok(!B.some(b=>corners(b).some(([x,z])=>inBay(x,z))),'nothing on land stands in the water');
const S=stacks().filter(s=>s.id!=='con40_r');let ov=0;for(let i=0;i<S.length;i++)for(let j=i+1;j<S.length;j++){const a=S[i],b=S[j],la=a.id==='con20'?3:6.05,lb=b.id==='con20'?3:6.05;if(Math.abs(a.y-b.y)<2.5&&Math.abs(a.x-b.x)<la+lb&&Math.abs(a.z-b.z)<2.4)ov++;}ok(!ov,`${S.length} stacked boxes, none inside another (${ov})`);
const flo=S.filter(s=>s.y>0&&!S.some(q=>Math.abs(q.y-(s.y-2.592))<.01&&Math.abs(q.z-s.z)<.1&&Math.abs(q.x-s.x)<4));ok(!flo.length,'none floats '+JSON.stringify(flo[0]||''));
let jump=[],close=0,share=0,low=0,prev=null,n=0;const dt=.1,D=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
for(let t=0;t<CYCLE*2;t+=dt){const L=[loopAt(0,t),loopAt(1,t+HALF*.5)];if(L[0].hook&&L[1].hook&&L[0].hook.who===L[1].hook.who)share++;const bx=L.flatMap(l=>l.box);for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)if(D(bx[i],bx[j])<2.3)close++;for(const b of bx)if(b.y<1.2&&b.y>0)low++;
  if(Math.hypot(L[0].pin[0]-L[1].pin[0],L[0].pin[1]-L[1].pin[1])<9&&L[0].moving&&L[1].moving)close+=0;
  if(prev)bx.forEach((b,i)=>{const d=D(b,prev[i]);if(d>1.6)jump.push([t.toFixed(1),i,d.toFixed(2)]);});prev=bx;n++;}
ok(!jump.length,`the four working boxes never jump in ${n} steps `+JSON.stringify(jump.slice(0,6)));ok(!close,`no two of them in one place (${close})`);ok(!share,`one crane never has two jobs at once (${share})`);
const a=loopAt(0,0),b=loopAt(0,CYCLE-.001);ok(a.box.every((q,i)=>D(q,b.box[i])<.5),'the round closes on itself');
// the tractors: outlines along both paths
{let m=0,w='';for(let t=0;t<CYCLE;t+=.25){const L=[loopAt(0,t),loopAt(1,t+HALF*.5)],R=L.map(l=>{const mk=(x,z,y,f,b,h)=>({x:x+Math.sin(y)*(f-b)/2,z:z+Math.cos(y)*(f-b)/2,ux:Math.cos(y),uz:-Math.sin(y),hw:h,hd:(f+b)/2});return [mk(l.pin[0],l.pin[1],l.yaw,5,.8,1.25),mk(l.pin[0],l.pin[1],l.trail,1,11.6,1.25)];});for(const p of R[0])for(const q of R[1])if(hit(p,q)){m++;w=w||`${t} ${L[0].pin} ${L[1].pin}`;}
    for(const p of R.flat())for(const k of B)if(!/ptractor|chassis/.test(k.id)&&hit(p,k)){m++;w=w||`${k.id} ${k.x|0},${k.z|0} t${t}`;}}ok(!m,`the tractors miss each other and everything that stands (${m} ${w})`);}
// the train
{let on=0,warnBefore=1e9,first=null,wt=null,J=0,px=null;for(let t=0;t<TRAIN.period;t+=.1){const T=trainAt(t);if(px!=null&&Math.abs(T.x-px)>2.4&&!T.gone)J++;px=T.x;if(T.across&&wt==null)wt=t;if(first==null&&T.x-8.5<PT.lane.x+5.5&&T.x+92>PT.lane.x-5.5&&!T.gone)first=t;if(!T.gone&&T.x-8.5<PT.lane.x+5&&T.x+92>PT.lane.x-5&&!T.across)on++;}
  ok(first-wt>=2.5,`the lamps start ${(first-wt).toFixed(1)} s before the train reaches the road`);ok(!on,`never on the crossing without them (${on})`);ok(!J,'it runs smoothly');}
ok(portY(1120,250)===.15&&portY(1000,232)===0&&portY(982,257)>.19,'kerbs and the crossing\'s hump');void PADS;void TOPS;
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
