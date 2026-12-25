// Facing people, holding them up, and robbing a place (owner, 2026-12-22 and 25: "robberies, NPC interaction ... like GTA 6"; REQUESTS.md). Rules and
// numbers only: main.js and stickup.js play them with real people. Nobody under 18 is ever part of any of it. The money is its own purse of dirty
// cash (sim.street(who).dirty): never his real pocket or bank, and not his game wallet either until a fence cleans it.
import {ITEMS} from './bag.js';
const cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),h=(i,k)=>{let x=((i+1)*374761393+k*668265263)|0;x=Math.imul(x^x>>>13,1274126177);return ((x^x>>>16)>>>0)/4294967296;};
// who somebody is, always the same for the same person: nerve = stands up to him, temper = swings, honest = calls it in, armed = carries, cash
const WALLET={jogger:[0,20],student:[5,45],'hot dog vendor':[60,220],'office worker':[30,190],'delivery driver':[40,140],tourist:[80,320],businessman:[90,420]};
export function person(p,job=p.kind&&p.kind.job||''){if(p.who)return p.who;const i=p.i||0,[a,b]=WALLET[job]||[15,130];
  return p.who={nerve:cl(.1+h(i,11)*.85),temper:h(i,12),honest:cl(.25+h(i,13)*.75),armed:h(i,14)<.07,cash:Math.round(a+(b-a)*h(i,15)),jewel:h(i,16)<.14,mood:0,robbed:0,met:0};}
// how sure of himself he looks: what is in his hands, a mask, street skill
export function menace({gun=null,melee=false,mask=false,skill=0}={}){const d=gun&&ITEMS[gun];return cl((d?d.type==='long'?.86:.7:melee?.45:.16)+(mask?.1:0)+skill*.025);}
const SAY={
  greet:{warm:['Hey! Good to see you again.','Look who it is.'],ok:['Hey, how are you doing?','Morning. Nice day for it.','What is up?'],cold:['Do I know you?','Yeah, hi. Busy.'],scared:['Please, I do not want any trouble.','Just... stay over there.']},
  taunt:{shove:['Say that again. Go on.'],walk:['Whatever, man.','You are not worth it.'],fight:['That is it. Come here!'],scared:['Okay, okay! I am going.']},
  calm:{yes:['...All right. We are good.','Fine. Fine. Let us both breathe.'],no:['Do not tell me to calm down!']},
  rob:{give:['Take it! Just take it, please.','Here. That is all I have got.'],run:['Help! Somebody help!'],fight:['You picked the wrong one!'],draw:['Bad idea, friend.'],freeze:['I... I cannot... please...'],child:['...']}};
const line=(k,q,r)=>{const L=SAY[k][q];return L[Math.floor(r()*L.length)];};
// what they do when he faces them. what = greet | taunt | calm | rob; m = menace(); returns {act, say, cash, jewel}: act chat | walk | fight | run | give | freeze | draw | calm
export function face(p,what,m=0,rand=Math.random){const w=person(p),r=rand;w.met++;
  if(what==='greet'){const q=w.robbed||w.mood<-.6?'scared':m>.6?'scared':w.mood>.35?'warm':w.mood<-.2?'cold':'ok';if(q!=='scared')w.mood=cl(w.mood+.08,-1,1);return {act:q==='scared'?'walk':'chat',say:line('greet',q,r)};}
  if(what==='taunt'){w.mood=cl(w.mood-.3,-1,1);const q=m>.6&&w.nerve<.8?'scared':w.temper>.72&&w.nerve>.45?'fight':w.temper>.45?'shove':'walk';return {act:q==='scared'?'run':q==='shove'?'shove':q,say:line('taunt',q,r)};}
  if(what==='calm'){const ok=r()<.35+(1-w.temper)*.45-(m>.6?.4:0)-(w.robbed?.3:0);if(ok)w.mood=Math.max(w.mood,-.15);return {act:ok?'calm':'angry',say:line('calm',ok?'yes':'no',r)};}
  // a hold-up: the more it scares them the more likely they hand it over; the nervous freeze or run; the hard ones fight or pull their own
  const f=m-w.nerve*.72;let q=f>.42?'give':f>.2?(r()<.55?'give':r()<.5?'run':'freeze'):f>-.02?(r()<.35?'give':r()<.6?'run':'fight'):w.armed?'draw':w.temper>.4?'fight':'run';if(w.armed&&w.nerve>.75&&f<.35)q='draw';
  w.mood=-1;const o={act:q,say:line('rob',q,r),cash:0,jewel:false};if(q==='give'){o.cash=w.cash;o.jewel=w.jewel;w.cash=0;w.jewel=false;w.robbed++;if(!o.cash&&!o.jewel)o.say='I have nothing left!';}return o;}
// ask a frozen one again: they come round
export const again=(p,m,rand)=>face(p,'rob',cl(m+.3),rand);
// a hand in a pocket, from behind and unseen: chance by street skill; caught = they know
export function pickpocket(p,{skill=0,behind=true,moving=false}={},rand=Math.random){const w=person(p),c=cl(.34+skill*.055+(behind?.25:-.25)-(moving?.12:0)-w.nerve*.1,.03,.95);if(rand()<c){const cash=w.cash;w.cash=0;const jewel=w.jewel&&rand()<.4;if(jewel)w.jewel=false;return {ok:true,cash,jewel};}w.mood=-1;return {ok:false,cash:0};}
// ---- a place. till, safe and goods are what is in it; staff nerve; alarm = has a button; camera = has a recorder in the back; guard; shut = days closed after
export const PLACES={
  shop:{till:[140,680],safe:[900,2600],goods:null,alarm:.6,camera:true,shut:2},
  showroom:{till:[300,900],safe:[3200,8800],goods:null,alarm:.9,camera:true,guard:.3,shut:3},
  jeweller:{till:[400,1300],safe:[4200,12000],goods:['o_jewels',8,16],alarm:1,camera:true,guard:.7,shut:4},
  bar:{till:[220,760],safe:[700,2400],goods:null,alarm:.35,camera:false,shut:2}};
const span=([a,b],r)=>Math.round((a+(b-a)*r())/10)*10;
export class Stickup{
  // key = the place, kind = PLACES, staff = the one at the till (person() reads them), st = what is saved about places: {key:{shut,hits}}
  constructor(key,kind,staff,{rand=Math.random,saved={},day=0}={}){const d=PLACES[kind]||PLACES.shop,r=rand,past=saved[key]||{hits:0};Object.assign(this,{key,kind,d,staff,rand,saved,day,past});
    this.w=person(staff);this.nerve=cl(this.w.nerve+past.hits*.06);this.till=span(d.till,r);this.safe=span(d.safe,r);this.goods=d.goods?Math.floor(d.goods[1]+(d.goods[2]-d.goods[1])*r()):0;this.fear=0;this.bagged=0;this.took={cash:0,jewels:0};this.code=null;this.alarm=false;this.camera=d.camera;this.state='calm';this.t=0;this.events=[];this.reach=0;this.pin=String(1000+Math.floor(r()*9000));}
  static shut(saved,key,day){const p=saved[key];return !!(p&&p.shut>day);}
  // he aims and shouts. The first time starts it
  shout(m,dt=0){if(this.state==='calm'){this.state='held';this.fear=cl(.25+m*.7-this.nerve*.35);this.say(this.fear>.5?'Okay! Okay! Do not shoot!':'You do not want to do this, man.');}else this.fear=cl(this.fear+.22*m);return this.fear;}
  say(t){this.events.push({kind:'say',text:t});}
  // t passes. aimed = he keeps them covered; without that they get braver, go for the button or for what is under the counter
  step(dt,{aimed=true,m=.7,near=true}={}){if(this.state!=='held')return;this.t+=dt;this.fear=cl(this.fear+dt*(aimed&&near?.035*m:-.12));
    if(this.fear<.3){this.reach+=dt*(1+this.nerve);if(this.reach>1.4&&!this.warned){this.warned=true;this.events.push({kind:'reach'});}   // seen: a hand going under the counter; one more shout stops it
      if(this.reach>3.2){this.reach=0;this.warned=false;if(this.w.armed&&this.nerve>.6){this.state='fight';this.events.push({kind:'draw'});}else if(!this.alarm&&this.rand()<this.d.alarm)this.ring('button');}}
    else{this.reach=Math.max(0,this.reach-dt*2);if(!this.reach)this.warned=false;
      if(aimed&&near&&this.bagged<this.till){const n=Math.min(this.till-this.bagged,Math.max(1,Math.round(dt*this.till*(.05+.09*this.fear))));this.bagged+=n;if(this.bagged>=this.till){this.events.push({kind:'bag',cash:this.till});this.say('That is all of it. That is everything in the till.');}}}}
  // the bag on the counter is only his once he picks it up
  grab(){if(this.bagged<=0)return 0;const n=this.bagged;this.till-=n;this.bagged=0;this.took.cash+=n;return n;}
  askCode(m){if(this.state!=='held'||this.code)return !!this.code;if(this.fear+m*.2>.55+this.nerve*.25){this.code=this.pin;this.say(`It is ${this.pin}! Please.`);return true;}this.fear=cl(this.fear-.05);this.say('I do not know it. Only the manager does.');return false;}
  open(code){if(this.safe<=0)return 0;if(String(code)!==this.pin)return -1;const n=this.safe;this.safe=0;this.took.cash+=n;return n;}
  // forced with the crowbar (slow, loud) or blown (burns some of it)
  blow(){if(this.safe<=0)return 0;const n=Math.round(this.safe*(.6+.2*this.rand())/10)*10;this.safe=0;this.took.cash+=n;this.ring('blast');return n;}
  pick(){if(this.goods<=0)return 0;this.goods--;this.took.jewels++;return 1;}
  cutAlarm(){if(this.alarm)return false;this.d={...this.d,alarm:0};return true;}
  wipeCamera(){const had=this.camera;this.camera=false;return had;}
  ring(why){if(this.alarm)return;this.alarm=true;this.events.push({kind:'alarm',why});}
  // walks out: shut for some days, they are readier next time
  leave(){const any=this.took.cash+this.took.jewels>0||this.state!=='calm';if(any){const p=this.saved[this.key]||(this.saved[this.key]={hits:0});p.hits++;p.shut=this.day+this.d.shut;}this.state='over';return {...this.took,camera:this.camera&&any,alarm:this.alarm};}}
// ---- after. A fence pays part of what goods are worth and cleans cash for a cut; both better the longer they know him
const WORTH={o_jewels:[180,520]};
export const fenceRate=rep=>cl(.38+rep/100*.27,.38,.65),cleanCut=rep=>cl(.25-rep/100*.13,.12,.25);
export function fenceOffer(items,rep=0,seed=1){let n=0;for(const e of items){const w=WORTH[e.id];if(!w)continue;for(let k=0;k<(e.n||1);k++)n+=w[0]+(w[1]-w[0])*h(seed*31+k,21);}return Math.round(n*fenceRate(rep)/5)*5;}
export const cleaned=(cash,rep=0)=>Math.floor(cash*(1-cleanCut(rep)));
