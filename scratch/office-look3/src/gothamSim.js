// Gotham going on by itself (owner, 2026-12-17: "crime happens on its own constantly… the family is fully autonomous… villains stay our own originals"; each
// with "a lair, henchmen, a boss fight and recurring escapes"). Pure rules, no drawing: gothamPlay.js puts bodies on it, test-gotham-sim.mjs plays it.
// The clock runs whenever he is in Gotham, whether he lifts a hand or not. Nothing here touches his money: what is found goes to the workshop as salvage.
import {GT,BLOCKS,LANDMARKS,ROGUES,gothamItems} from './gothamPlan.js';
import {newRecord,FOES,gain} from './combatSim.js';
const PI=Math.PI,cl=(v,a,b)=>v<a?a:v>b?b:v,hyp=Math.hypot;
// ---- where a man can stand, to the hand's breadth (the city's walk grid is two metres)
let cells=null;const C=8,key=(x,z)=>Math.floor(x/C)*4096+Math.floor(z/C);
function walls(){if(cells)return cells;cells=new Map();for(const i of gothamItems()){if(!i.obb||i.far)continue;const c=Math.cos(i.yaw),s=Math.sin(i.yaw);for(const [x,z,w,d] of i.obb){const X=i.x+x*c+z*s,Z=i.z-x*s+z*c,W=Math.abs(w*c)+Math.abs(d*s)+1,D=Math.abs(w*s)+Math.abs(d*c)+1,o={X,Z,c,s,w,d,h:/^gt_(hydrant|bin|bollard|newsbox|dumpster|crates|bags|drums|bench)$/.test(i.id)?1.2:9};
      for(let a=Math.floor((X-W)/C);a<=Math.floor((X+W)/C);a++)for(let b=Math.floor((Z-D)/C);b<=Math.floor((Z+D)/C);b++){const k=a*4096+b;(cells.get(k)||cells.set(k,[]).get(k)).push(o);}}}return cells;}
export function ground(x,z,m=0){const I=GT.isle,P=GT.pier;if(x>GT.quay+.5+m&&x<2168-m&&z>388+m&&z<784)return true;if(z>=784&&z<P.z1-.4-m&&x>P.x0+.4+m&&x<P.x1-.4-m)return true;
  if(hyp((x-I.x)/(I.rx-m),(z-I.z)/(I.rz-m))<.88)return true;return x>I.x&&x<=GT.quay+2&&Math.abs(z-GT.cause.z)<GT.cause.hw-.4-m;}
export function wallAt(x,z,m=0,h=0){for(const o of walls().get(key(x,z))||[]){if(o.h<h)continue;const dx=x-o.X,dz=z-o.Z,u=dx*o.c-dz*o.s,v=dx*o.s+dz*o.c;if(Math.abs(u)<o.w+m&&Math.abs(v)<o.d+m)return true;}return false;}
export const hard=(x,z,m=0)=>!ground(x,z,Math.max(0,m))||wallAt(x,z,m);
// ---- the corners where it happens: alleys, pavements, the quay, under the pier lights
export const SPOTS=(()=>{const o=[],put=(x,z,w)=>{for(let r=0;r<5;r++)for(let i=0;i<8;i++){const a=i*PI/4,X=x+Math.sin(a)*r,Z=z+Math.cos(a)*r;if(!hard(X,Z,.7)&&!hard(X+1.6,Z,.4)&&!hard(X-1.6,Z,.4)&&!hard(X,Z+1.6,.4)&&!hard(X,Z-1.6,.4)){o.push({x:X,z:Z,w});return;}}};
  for(const b of BLOCKS){const [x0,z0,x1,z1]=b.kerb,L=LANDMARKS[b.i+','+b.j],[p,q,r,s]=b.in;if(!(b.i===0&&b.j>=3)&&!(L&&L.whole)){put((p+r)/2,(q+s)/2,'alley');put(p+12,(q+s)/2,'alley');put(r-12,(q+s)/2,'alley');}put((x0+x1)/2,z0+2.2,'street');put(x0+2.2,(z0+z1)/2+7,'street');put(x1-2.2,(z0+z1)/2-9,'street');}
  for(const z of [410,440,500,540,600,700,750])put(1812,z,'quay');for(const [x,z] of [[1900,800],[1972,802],[2040,800]])put(x,z,'pier');return o;})();
export const street=(x,z)=>{const near=(L,v)=>L.reduce((a,b)=>Math.abs(b.v-v)<Math.abs(a.v-v)?b:a);const a=near(GT.ave.map(q=>({v:q.x,n:q.name})),x),s=near(GT.st.map(q=>({v:q.z,n:q.name})),z),t=n=>n.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase()).replace(/ St$/,' Street').replace(/ Ave$/,' Avenue');return x<1846?'the quay by '+t(s.n):z>784?'the old pier':`${t(a.n)} and ${t(s.n)}`;};
// ---- what goes on. n = how many of them; wait = seconds before it is over without anyone
export const KINDS=[
  {id:'mug',w:5,at:['alley','street'],n:[1,2],wait:170,xp:30,rep:1,victim:1,say:'Mugging'},
  {id:'beat',w:3,at:['alley','quay'],n:[2,3],wait:170,xp:45,rep:2,victim:1,say:'Man down, more than one on him'},
  {id:'shop',w:3,at:['street'],n:[2,3],wait:200,xp:50,rep:2,say:'Shop window gone, men inside'},
  {id:'deal',w:2,at:['quay','alley'],n:[3,4],wait:240,xp:65,rep:2,say:'A deal going down'},
  {id:'crew',w:3,at:['quay','pier','street','alley'],n:[3,5],wait:260,xp:90,rep:3,rogue:1,say:'at work'},
  {id:'hostage',w:1,at:['street','alley'],n:[4,5],wait:300,xp:120,rep:4,victim:1,lvl:3,rogue:1,say:'holding somebody'}];
// who works for whom, and what level he had better be
export const CREW={jack:{foe:'jack',men:['batter','thug','pitcher'],lvl:2},riddle:{foe:'riddle',men:['batter','thug','thug'],lvl:4},fear:{foe:'fear',men:['bruiser','thug','pitcher'],lvl:7},boss:{foe:'gilt',men:['batter','bruiser','thug'],lvl:3},green:{foe:'green',men:['thug','pitcher','batter'],lvl:9},brute:{foe:'tonnage',men:['bruiser','batter','batter'],lvl:11},cold:{foe:'rime',men:['batter','pitcher','bruiser'],lvl:13}};
export const rogue=id=>ROGUES.find(r=>r.id===id);
// what each is building towards, told over the police radio
export const SCHEME={jack:'the old fairground has lights on. He is wiring the pier with fireworks',riddle:'every clock in the city just stopped, and there is a question on the face of the Meridian',fear:'the gates at Blackmere are open and nobody is coming out',boss:"Gilt has the judges at his tables tonight and a ledger with all of their names in it",green:'the glasshouse on Vesper has come through its own roof',brute:'something is throwing containers on the quay',cold:'it is snowing on Lantern Street, and only there'};
export const FAMILY=[{id:'batman',name:'Batman',home:[2008,410],skill:.96},{id:'selina',name:'Selina',home:[2110,520],skill:.9},{id:'huntress',name:'Huntress',home:[1880,430],skill:.86},{id:'robin',name:'Robin',home:[2030,470],skill:.8},{id:'batgirl',name:'Batgirl',home:[1960,640],skill:.92},{id:'batwoman',name:'Batwoman',home:[2090,700],skill:.9},{id:'nightwing',name:'Nightwing',home:[1870,560],skill:.92}];
export const RANKS=[[0,'A stranger in a mask'],[12,'Somebody the police have noticed'],[40,'Trusted on the scanner'],[90,'One of the family'],[180,'A name they lower their voices for'],[320,'Gotham sleeps because of him']];
export const rank=rep=>{let r=0;for(let i=0;i<RANKS.length;i++)if((rep||0)>=RANKS[i][0])r=i;return {i:r,name:RANKS[r][1],next:RANKS[r+1]?RANKS[r+1][0]:null};};
// ---- his record here (person.gotham): the same shape the fighting uses, with nothing worn but the suit he builds
export const newGotham=()=>({...newRecord(),crowns:0,weapon:'fists',shield:null,weapons:{fists:0},shields:{},armour:{helm:null,chest:['suit',0],gauntlets:['suit',0],greaves:['suit',0],cape:null},sets:{suit:1},mats:{ore:0,star:0,ember:0},flasks:3,rep:0,cases:0,late:0,rogues:{},shift:0});
export const PARTS={chest:'Vest',gauntlets:'Gloves',greaves:'Boots',fists:'Knuckles',baton:'Batons',katana:'Sword'};
export const partCost=l=>l>=6?null:Math.round(22*Math.pow(1.62,l));
export function improve(r,k){const a=PARTS[k]&&(k in r.armour?r.armour[k]&&r.armour[k][1]:r.weapons[k]),c=a==null?null:partCost(a);if(c==null||r.crowns<c)return false;r.crowns-=c;if(k in r.armour)r.armour[k][1]++;else r.weapons[k]++;return true;}
const HOUR=3600e3;
export class City{
  // now() = real milliseconds: a man in Blackmere stays the best part of a day, whether the game is open or not
  constructor(rec,{seed=5,now=()=>Date.now()}={}){this.rec=rec;this.now=now;this.r=seed*7919+13;this.t=0;this.calls=[];this.n=0;this.next=6;this.out=[];this.ev=[];this.tide=0;
    this.fam=FAMILY.map((f,i)=>({...f,x:f.home[0],z:f.home[1],st:'watch',to:null,busy:0,rest:i%3===2?60:0,call:null}));this.with=null;}
  rnd(){this.r=(this.r*9301+49297)%233280;return this.r/233280;}
  pick(L,w=()=>1){let s=L.reduce((a,q)=>a+w(q),0)*this.rnd();for(const q of L){s-=w(q);if(s<=0)return q;}return L[L.length-1];}
  say(k,o={}){this.ev.push({k,...o});}
  state(id){const R=this.rec.rogues[id]||(this.rec.rogues[id]={plan:0,beat:0,until:0});return R;}
  free(id){return this.state(id).until<=this.now();}
  // the one whose night it is: his plan is ready
  get ripe(){return ROGUES.find(r=>this.free(r.id)&&this.state(r.id).plan>=1)||null;}
  boost(){return cl((this.rec.lvl-1)/12,0,1);}
  tier(){return Math.floor((this.rec.lvl-1)/3);}
  start(at=null){const L=SPOTS.filter(s=>!this.calls.some(c=>hyp(c.x-s.x,c.z-s.z)<40)&&(!at||hyp(at.x-s.x,at.z-s.z)>28));const K=this.pick(KINDS.filter(k=>!k.lvl||this.rec.lvl>=k.lvl),k=>k.w),F=L.filter(s=>K.at.includes(s.w)),A=F.length?F:L;if(!A.length)return null;
    const s=this.pick(A,q=>at?1/(20+hyp(at.x-q.x,at.z-q.z)):1);let who=null;const G=ROGUES.filter(r=>this.free(r.id)&&CREW[r.id].lvl<=this.rec.lvl+3);if(K.rogue&&G.length)who=this.pick(G,r=>1+3*this.state(r.id).plan+60/(40+hyp(r.x-s.x,r.z-s.z)));
    const n=K.n[0]+Math.floor(this.rnd()*(K.n[1]-K.n[0]+1)),C=who&&CREW[who.id].men;const men=[];for(let i=0;i<n;i++)men.push(C?C[i%C.length]:this.rnd()<.62?'thug':this.rnd()<.6?'batter':this.rec.lvl>3&&this.rnd()<.5?'bruiser':'pitcher');
    const c={id:++this.n,kind:K.id,K,x:s.x,z:s.z,where:street(s.x,s.z),men,down:0,who:who&&who.id,t:0,left:K.wait,st:'on',by:null,say:who?`${who.crew[0].toUpperCase()+who.crew.slice(1)} ${K.say}`:K.say};this.calls.push(c);this.say('call',{c});return c;}
  // a man of a call is down; the last one ends it
  drop(c){if(c.st!=='on')return;c.down++;if(c.down>=c.men.length)this.done(c,'him');}
  done(c,by){if(c.st!=='on')return;c.st='over';c.by=by;const r=this.rec;if(by==='him'){r.cases++;r.rep+=c.K.rep;c.up=gain(r,c.K.xp);r.crowns+=4+c.men.length*2;if(c.who){const S=this.state(c.who);S.plan=Math.max(0,S.plan-.14);}}this.say('over',{c,by});for(const f of this.fam)if(f.call===c){f.call=null;f.st='watch';f.to=null;}}
  // Gotham moves on dt seconds. me = where he is standing, or null
  step(dt,me=null){this.ev=[];this.t+=dt;const r=this.rec;
    if((this.next-=dt)<=0){const busy=this.calls.filter(c=>c.st==='on').length;this.next=busy>=4?12:22+this.rnd()*34;if(busy<4)this.start(me);}
    for(const c of this.calls){if(c.st!=='on')continue;c.t+=dt;const mine=me&&hyp(me.x-c.x,me.z-c.z)<34;c.mine=!!mine;if(!mine&&!c.by)c.left-=dt;
      if(c.left<=0){c.st='over';c.by='nobody';r.late=(r.late||0)+1;if(c.who)this.state(c.who).plan+=.1;this.say('late',{c});for(const f of this.fam)if(f.call===c){f.call=null;f.st='watch';}}
      // nobody there after a while: whoever is nearest and not resting goes
      else if(!c.by&&c.t>(mine?8:26)&&!this.fam.some(f=>f.call===c)){const f=this.fam.filter(f=>!f.call&&f.rest<=0&&f.id!==this.with).sort((a,b)=>hyp(a.x-c.x,a.z-c.z)-hyp(b.x-c.x,b.z-c.z))[0];if(f&&(!mine||c.men.length>2)){f.call=c;f.st='go';f.to=[c.x,c.z];this.say('go',{f,c});}}}
    this.calls=this.calls.filter(c=>c.st==='on'||(c.gone=(c.gone||0)+dt)<20);this.family(dt,me);this.rogues(dt);return this.ev;}
  // over the roofs in a straight line; a call that is not his is fought out by the clock
  family(dt,me){for(const f of this.fam){f.rest=Math.max(0,f.rest-dt);if(this.with===f.id){if(me){f.x=me.x;f.z=me.z;}f.call=null;f.st='with';continue;}if(f.st==='with')f.st='watch';
      if(f.st==='watch'){if(!f.to||hyp(f.to[0]-f.x,f.to[1]-f.z)<3){if((f.idle=(f.idle||0)-dt)<=0){f.idle=6+this.rnd()*18;const a=this.rnd()*2*PI,d=20+this.rnd()*50;f.to=[cl(f.home[0]+Math.sin(a)*d,1800,2150),cl(f.home[1]+Math.cos(a)*d,396,776)];}}}
      const sp=f.st==='go'?11:4.5;if(f.to&&f.st!=='fight'){const d=hyp(f.to[0]-f.x,f.to[1]-f.z),k=Math.min(1,sp*dt/Math.max(.01,d));f.x+=(f.to[0]-f.x)*k;f.z+=(f.to[1]-f.z)*k;if(f.st==='go'&&d<2.5){f.st='fight';f.busy=(f.call?f.call.men.length-f.call.down:1)*(7-3*f.skill)+3;if(f.call)f.call.by=f.id;this.say('there',{f,c:f.call});}}
      if(f.st==='fight'){const c=f.call;if(!c||c.st!=='on'){f.st='watch';f.call=null;f.to=null;continue;}if(c.mine)continue;f.busy-=dt;if(f.busy<=0){f.rest=90+this.rnd()*240;if(this.rnd()<f.skill)this.done(c,f.id);else{c.by=null;c.t=0;f.call=null;f.st='watch';this.say('slip',{f,c});}}}}}
  // their plans come on slowly, one ahead of the others; those inside find their way out
  rogues(dt){const L=ROGUES.filter(r=>CREW[r.id].lvl<=this.rec.lvl+2);let lead=null;for(const r of L){const S=this.state(r.id);if(!this.free(r.id)){S.in=1;continue;}if(S.in){S.in=0;S.plan=.15;this.say('escape',{r});}if(!lead||S.plan>this.state(lead.id).plan)lead=r;}
    if(this.ripe||!lead)return;for(const r of L)if(this.free(r.id)){const S=this.state(r.id);S.plan+=dt/(r===lead?1100:3200);if(S.plan>=1){S.plan=1;this.say('ripe',{r});break;}}}
  // he has put one of them down
  caught(id){const S=this.state(id),was=S.plan>=1;S.beat++;S.plan=0;S.until=this.now()+(9+((S.beat*7)%5)*3)*HOUR;S.in=1;this.rec.rep+=was?14:8;this.say('caught',{r:rogue(id)});return S;}
  tierOf(id){return Math.min(6,this.state(id).beat);}
}
