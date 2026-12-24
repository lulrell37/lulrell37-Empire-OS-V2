// node test-tour-sim.mjs : the walks with Doom and the doombots' rounds, played without a picture (tourPlay.js) on the real walking grids of the town and the castle.
import {TourPlay,ROUNDS,settle,pick,CASTLE_TOUR,TOWN_TOUR,ROUND} from './src/tourPlay.js';import {newRecord} from './src/combatSim.js';
let f=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)f++;};
const r=newRecord();for(let i=0;i<30;i++){const was=[...(r.rounds||[])],L=pick(r);if(L.length<2||L.some(q=>was.includes(q.id)))ok(false,'a round repeats the last one '+L.map(q=>q.id));}ok(true,'thirty rounds, none repeats the last');
for(const e of ROUNDS)for(const o of e.opts){const q=newRecord(),n=settle(q,o);if(!(n>=0&&q.crowns>=0&&o[1].length>20))ok(false,e.id);}ok(ROUNDS.every(e=>e.opts.length>1),'every meeting has a choice and an outcome');
{const q=newRecord();q.crowns=2;settle(q,['','',{crowns:-6}]);ok(q.crowns===0,'crowns never go under nothing');}
ok(!/kneels? before|bows? to (him|you)/i.test(JSON.stringify([CASTLE_TOUR,TOWN_TOUR,ROUNDS])),'nobody kneels');
const play=async(kind,follow)=>{const said=[],P={x:940,z:-2589,mode:'city',home:null},mk=()=>({b:{free(){},pose(){}},ha:{after(){}},dressed:true,fig:{userData:{rigged:{}},position:{set(){}},rotation:{set(){}}}});let stored=0,likes=0,talk=0;
 const T=new TourPlay({P,places:{byId:()=>null},keep:null,rec:()=>r,like:n=>likes+=n,save(){},status:s=>said.push(s),dialog:(d,cb)=>{cb({k:'r0'});talk++;},talking:()=>false,fill(){},nav:{nearest:(x,z)=>[x,z],path:(a,b,x,z)=>[[(a+x)/2,(b+z)/2],[x,z]]},free:()=>true,ground:()=>0,sparrer:()=>({prepare:async()=>{},body:mk,store:()=>stored++}),day:()=>5,away:()=>false});
 await T.start(kind);const n=T.men.length;let t=0,far=0;for(;t<900&&T.on;t+=.05){T.step(.05);if(!T.on)break;const w=T.men[0].w,d=Math.hypot(P.x-w.x,P.z-w.z);far=Math.max(far,d);if(follow&&d>2.5&&T.st!=='home'){P.x+=(w.x-P.x)/d*.1;P.z+=(w.z-P.z)/d*.1;}}
 return {t,said,n,stored,likes,talk,far,on:T.on,i:T.i};};
let a=await play('town',true);ok(!a.on&&a.said.filter(s=>s[0]==='“').length===TOWN_TOUR.length&&a.stored===a.n&&a.likes===3,`the town: ${a.t.toFixed(0)} s, every stop said, Doom goes home`);
a=await play('patrol',true);ok(!a.on&&a.talk>=2&&a.stored===2,`the rounds: ${a.t.toFixed(0)} s, ${a.talk} meetings`);
a=await play('town',false);ok(a.on&&a.far<11&&a.i<2,'he does not leave him behind '+a.far.toFixed(1)+' m');
console.log(f?f+' FAILED':'ALL PASS');process.exit(f?1:0);
