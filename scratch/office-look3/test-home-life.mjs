// Home life (src/homeLife.js) in a two-floor house drawn on paper: everyone's own queue, the autonomy setting, switching, supper. No browser.
import {HomeLife} from './src/homeLife.js';import {freeSeat} from './src/homeLife.js';import {USES} from './src/amenities.js';
let fails=0;const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m,x);if(!c)fails++;};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const nav={at:(x,z)=>Math.abs(x)<9&&Math.abs(z)<9,nearest:(x,z)=>[Math.max(-8.9,Math.min(8.9,x)),Math.max(-8.9,Math.min(8.9,z))],path:(a,b,x,z)=>Math.abs(x)<9&&Math.abs(z)<9?[[x,z]]:null};
const home={floor:0,floors:[{y:0,nav},{y:3,nav}],stairPoints:()=>[{floor:0,to:1,x:0,z:8,go:[0,7],land:[0,4],flight:[[0,7,0],[0,4,3]]},{floor:1,to:0,x:0,z:4,go:[0,4],land:[0,7],flight:[[0,4,3],[0,7,0]]}]};
const N=()=>({bladder:80,hunger:80,energy:80,hygiene:80,fun:80,social:80});
const life={s:{player:'dion',chars:{}},charOf:id=>life.s.chars[id]||(life.s.chars[id]={needs:N()}),fill(d,m,w){const n=life.charOf(w||life.s.player).needs;for(const k in d)n[k]=Math.max(0,Math.min(100,n[k]+d[k]));},addMoodlet(){},save(){}};
const P={mode:'home',home:'dion',x:0,z:0,yaw:0,act:null},me={got:true};
const meAct={seat:null,walk:(x,z)=>{me.to=[x,z];me.n=20;return true;},arrived:()=>{if(me.to&&--me.n<=0){P.x=me.to[0];P.z=me.to[1];me.to=null;}return !me.to;},face(){},sit(s){P.x=s.x;P.z=s.z;P.act={sit:true,use:'job'};meAct.seat=s;},stand(){P.act=null;meAct.seat=null;},seated:()=>!!meAct.seat,lie(s){P.act={use:'job'};meAct.seat=s;},place(s){meAct.seat=s;},hide(){},act(){},stopAct(){},fill(r,h){const d={};for(const k in r)d[k]=r[k]*h;life.fill(d);},say(){},busy:()=>false};
const on=new Map(),tvs={key:s=>s.x+','+s.z,isOn:s=>on.has(tvs.key(s)),channelOf:s=>on.get(tvs.key(s)),turnOn:(s,c)=>on.set(tvs.key(s),c),turnOff:s=>on.delete(tvs.key(s))};
const fx=(use,x,z,fl,k='use')=>({k,use,x,z,fl,go:[x,z+1],box:[x-1.2,0,z-.5,x+1.2,.9,z+.5],name:use});
const FIX=[fx('toilet',-8,-8,0),fx('shower',-6,-8,0),fx('sink',-7,-8,0),fx('fridge',5,-8,0),fx('stove',7,-8,0),fx('tv',0,-4,0),fx('nap',4,2,0),{...fx(undefined,5,-6,1,'bed'),box:[4,0,-7,6,.6,-5]}];
let who=[{id:'elisa',stage:'adult',x:2,z:2,fl:0},{id:'dino',stage:'child',x:-3,z:1,fl:0},{id:'deandre',stage:'teen',x:3,z:-2,fl:1}];
const figs={elisa:{},dino:{},deandre:{},dion:{}};let hour=14,at=true;const dish={servings:0};let line=null,ate=[],overlap=0;
let hl;const jobUse=(it,k)=>({key:k,label:k,run:function*(J,a){yield* hl.use(J,a,it,k);}});
const couch=(it,k)=>({key:'couch',label:'couch',endless:true,run:function*(J,a){const st=freeSeat(it,s=>hl.seatTaken(s,a.id));if(!st)return;hl.keepSeat(a.id,st);yield {walk:st.front,floor:it.fl};try{yield {sit:st};yield {until:()=>J.more||J.stopping||J.limit&&J.t>J.limit};}finally{hl.keepSeat(a.id,null);yield {stand:true};}}});
const tv=(it)=>({key:'tv',label:'tv',endless:true,run:function*(J,a){const c=FIX[6],st=freeSeat(c,s=>hl.seatTaken(s,a.id));if(!st)return;hl.keepSeat(a.id,st);yield {walk:st.front,floor:0};try{yield {sit:st};if(!tvs.isOn(it))tvs.turnOn(it,'news');J.watching=it;yield {fill:{fun:40}};yield {until:()=>J.more||J.stopping||J.limit&&J.t>J.limit};}finally{J.watching=null;hl.keepSeat(a.id,null);if(!hl.watching(it,a.id))tvs.turnOff(it);yield {stand:true};}}});
const cook=id=>({canServe:()=>dish.servings>0,leftover:()=>null,dirtyItems:()=>[],serveJob:()=>({key:'serve',label:'plate',run:function*(J){yield {until:()=>!line};if(dish.servings<=0)return;line=id;try{yield {walk:[7,-6],floor:0};yield {wait:2};dish.servings--;J.served=true;}finally{line=null;}yield {wait:5};ate.push(id);life.fill({hunger:60},null,id===life.s.player?null:id);}})});
hl=new HomeLife({life,P,meAct,tvs,USES,rnd,place:()=>P.mode==='home'?'home:'+P.home:P.mode,atHome:()=>at,atOwnHome:()=>true,home:()=>home,folk:()=>at?who.filter(w=>w.id!==life.s.player).map(w=>({...w,fig:figs[w.id]})):[],put:(id,b)=>{const w=who.find(q=>q.id===id);if(w)Object.assign(w,{x:b.x,z:b.z,yaw:b.yaw,fl:b.fl});},hour:()=>hour,idle:()=>!P.act&&!me.to,playAct(){},stopAct(){},nameOf:id=>id,figOf:id=>figs[id],fixtures:()=>FIX,jobs:{tv,couch,use:jobUse},cook});
const run=(s,f)=>{for(let i=0;i<s*20;i++){hl.tick(.05);if(f)f();}};
const M=id=>hl.mind(id),need=(id,o)=>Object.assign(life.charOf(id).needs,o);
hl.setMode('off');const p0=JSON.stringify(who);run(60);ok(JSON.stringify(who.map(w=>[w.x,w.z]))===JSON.stringify(JSON.parse(p0).map(w=>[w.x,w.z])),'off: nobody moves on their own');
hl.setMode('family');ok(hl.mode==='family','the setting is kept in the save',life.s.autonomy);
need('elisa',{bladder:10});let used=0;run(40,()=>{if(M('elisa').b.sit&&hl.holders(FIX[0]).includes('elisa'))used=1;});ok(used&&life.charOf('elisa').needs.bladder>95,'household: she goes to the toilet when she needs it',life.charOf('elisa').needs.bladder.toFixed());
ok(!hl.holders(FIX[0]).length&&!M('elisa').b.sit,'and gets up again, the toilet free');
need('elisa',{hygiene:5});need('dino',{hygiene:5});run(160,()=>{if(hl.holders(FIX[1]).length>1)overlap++;});ok(!overlap&&life.charOf('elisa').needs.hygiene>90&&life.charOf('dino').needs.hygiene>90,'two want the shower: one waits for the other',[life.charOf('elisa').needs.hygiene,life.charOf('dino').needs.hygiene].map(Math.round));
hour=23;need('deandre',{energy:20,bladder:95});need('elisa',{energy:20,bladder:95});need('dino',{energy:95});let floors=new Set(),lay=new Set();run(90,()=>{for(const id of ['elisa','deandre']){if(M(id).doer.cur?.key==='sleep'&&M(id).b.lift)lay.add(id);floors.add(M(id).b.fl);}});ok(lay.size===2,'at night they go up to bed, two in the double bed',[...lay]);ok(Math.hypot(M('elisa').b.x-M('deandre').b.x,M('elisa').b.z-M('deandre').b.z)>.6,'side by side, not in the same spot');
hour=8;for(const id of ['elisa','deandre'])need(id,{energy:90});run(5);ok(!M('elisa').doer.cur||M('elisa').doer.cur.key!=='sleep','up in the morning');hour=14;
// supper
for(const id of ['elisa','dino','deandre']){need(id,N());need(id,{hunger:40});M(id).doer.clear();}run(3);dish.servings=4;const called=hl.callToMeal(dish,false);let two=0;run(90);ok(called>0&&ate.length===3&&dish.servings===1,'a meal for 4: the three others come for a plate each',JSON.stringify({ate,left:dish.servings}));
hl.setMode('off');for(const id of ['elisa','dino'])need(id,{hunger:95});ate=[];dish.servings=1;ok(hl.callToMeal(dish,false)===0,'off: they do not come by themselves');ok(hl.callToMeal(dish,true)===1,'called to eat they come, no more than there are plates');run(40);ok(ate.length===1,'and one ate');
// queues that stay with the person
const D=hl.doer('dion');D.push(tv(FIX[5]));run(4);ok(P.act&&P.act.sit&&on.size===1,'he is watching TV');D.push(jobUse(FIX[3],'snack'));D.cancel(D.queue[0].id);
const sw=(a,b)=>{const S=hl.leave(a);life.s.player=b;if(!who.some(w=>w.id===a))who.push({id:a,stage:'adult',x:P.x,z:P.z,fl:0});hl.enter(a,S,b);};
sw('dion','elisa');run(10);ok(on.size===1&&M('dion').b.sit&&hl.doer('dion').cur?.key==='tv','switched to Joanne: Dion goes on watching TV');ok(!hl.doer('elisa').busy&&!P.act,'her own queue is her own');
hl.doer('elisa').push(jobUse(FIX[3],'snack'));run(1);sw('elisa','dion');ok(P.act&&P.act.sit&&hl.doer('dion').cur?.key==='tv','back to him: still on the couch, still watching');ok(hl.doer('elisa').cur?.key==='snack','and she carries on with what she was told');need('elisa',{hunger:30});run(15);ok(!hl.doer('elisa').busy&&life.charOf('elisa').needs.hunger>45,'and finishes it');
hl.doer('dion').cancel(hl.doer('dion').cur.id);run(2);ok(on.size===0,'the TV goes off when the last one gets up');
// what he asks for beats what they picked
hl.setMode('all');need('dion',{fun:5});run(25);ok(hl.doer('dion').cur&&hl.doer('dion').cur.auto,'everyone: left standing, he finds something to do himself',hl.doer('dion').cur&&hl.doer('dion').cur.key);
hl.doer('dion').push(jobUse(FIX[3],'snack'));run(2);ok(hl.doer('dion').cur?.key==='snack','his order stops it and goes first');hl.setMode('off');run(30);
// leaving the house: an order waits, an own idea is dropped
hl.doer('elisa').push(tv(FIX[5]));run(12);ok(M('elisa').b.sit,'Joanne told to watch TV');sw('dion','elisa');hl.park('elisa');life.s.player='dion';at=false;P.home='x';run(3);ok(hl.doer('elisa').queue[0]?.key==='tv'&&!hl.doer('elisa').cur&&!on.size,'he goes to somebody elsewhere: her TV is off, the order waits in her queue');
life.charOf('elisa').needs.hunger=1;run(6);ok(life.charOf('elisa').needs.hunger>=35,'nobody starves while he is away');
console.log(fails?'FAILED '+fails:'ALL PASS');process.exit(fails?1:0);
