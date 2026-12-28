// Who works at The Velvet Crown and what it earns (owner, 2026-12-27: "dion own the strip club, he should be able to see reenue, control who works ther and does what , cintrol workers outfits, kick
// peopel out … Dancers can dance or walk the floor tending the crwod"). Rules only, no picture: clubFloor.js puts them in the room, bizTab.js is the page. Game money. Everybody on the list is
// grown (21 and over), and nobody under eighteen can work here, be let in or ask for anything.
import {LIVE} from './clubLive.js';import {NightSim,crowdFor,crownIsOpen} from './nightSim.js';import {WEAR,CLOTHS,cleanLook,cleanWear} from './simLook.js';
const DAY=864e5,cl=(v,a,b)=>Math.min(b,Math.max(a,v)),h32=n=>{let x=Math.imul(n^0x9e3779b9,2654435761);x=Math.imul(x^x>>>15,2246822519);return (x^x>>>13)>>>0;},at=(a,n)=>a[n%a.length];
export const OWNER='dion',ADULT=21,STAGE=5,WEEK=7,DONE=5;   // a dancer does five private dances a night, then she is finished
// what each kind of worker can be put on; pay is for a night worked, nothing for a night off
export const ROLES={dancer:{name:'Dancer',icon:'💃',jobs:['stage','floor'],pay:150,max:10},bar:{name:'Bartender',icon:'🍸',jobs:['bar'],pay:170,max:2},server:{name:'Server',icon:'🍾',jobs:['serve'],pay:130,max:3},security:{name:'Security',icon:'🛡',jobs:['door','room'],pay:210,max:4},dj:{name:'DJ',icon:'🎧',jobs:['dj'],pay:240,max:1},coat:{name:'Coat check',icon:'🧥',jobs:['coat'],pay:110,max:1}};
export const JOBS={stage:{do:'On stage',icon:'💡'},floor:{do:'Walk the floor',icon:'🚶'},bar:{do:'Behind the bar',icon:'🍸'},serve:{do:'Serve the tables',icon:'🍾'},door:{do:'On the door',icon:'🚪'},room:{do:'Watch the room',icon:'👁'},dj:{do:'In the DJ booth',icon:'🎧'},coat:{do:'At the coat check',icon:'🧥'},off:{do:'Night off',icon:'🌙'}};
export const IN={door:'The door',drinks:'The bar',bottles:'Bottle service',tips:'House share of the tips',dances:'Private dances'},OUT={wages:'Wages',stock:'Drinks bought in',rent:'Rent and power',tax:'Tax on the door'};
export const DANCE={one:120,two:210,low:80},CUTS=[20,30,40,50],RENT=1400;
const F=['Coco','Valentina','Sable','Domino','Ruby','Sienna','Zuri','Noelle','Bianca','Raven','Amara','Lola'],M=['Marcus','Andre','Terrell','Dominic','Isaac','Roman','Curtis','Elijah'],L=['Bright','Cole','Rivers','Knight','Stone','Vale','Hart','Lane'];
const W=(o,c)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,Array.isArray(v)?{id:v[0],color:v[1]}:{id:v}]));
// what they walk in wearing until the owner picks something else
export const FIT={dancer:[W({full:['bodycon_dress','#d9ab3c'],shoes:['stiletto_booties','#111114'],ears:'x_ear_hoops'}),W({full:['cut_out_dress','#b02a30'],shoes:['stiletto_booties','#111114'],ears:'x_ear_drops'}),W({full:['tube_dress','#6a4a86'],shoes:['heeled_ankle_boots','#111114'],neck:'x_neck_choker'}),W({full:['halter_romper','#8b8d92'],shoes:['knee_boots','#111114'],ears:'x_ear_big_hoops'}),W({full:['halter_dress_knee_length','#1f5a4a'],shoes:['stiletto_booties','#111114'],ears:'x_ear_drops'}),W({top:['bandeau_top','#6e1f28'],bottom:['mini_skirt','#111114'],shoes:['knee_boots','#111114']}),W({top:['turtleneck_halter_top','#d9ab3c'],bottom:['mini_skirt','#111114'],shoes:['heeled_ankle_boots','#111114']})],
  m:{bar:W({top:['shirt_and_tie','#f2f1ed'],bottom:'wool_pants',shoes:'shoes04'}),server:W({top:['button_down','#111114'],bottom:'wool_pants',shoes:'shoes04'}),security:W({full:'male_elegantsuit01',shoes:'shoes04'}),dj:W({top:['t_boxy_tee','#111114'],bottom:'t_cargo',shoes:'high_top_sneakers',hat:'ball_cap'}),coat:W({top:['button_down','#6e1f28'],bottom:'wool_pants',shoes:'shoes04'})},
  f:{bar:W({top:['fitted_shirt','#f2f1ed'],bottom:'high_waist_pants',shoes:'oxford_shoes_f'}),server:W({top:['fitted_shirt','#111114'],bottom:'pencil_skirt',shoes:'ballet_flats'}),security:W({full:'female_suit_2',shoes:'oxford_shoes_f'}),dj:W({top:['crop_top','#111114'],bottom:'t_cargo',shoes:'high_top_sneakers'}),coat:W({top:['fitted_shirt','#6e1f28'],bottom:'pencil_skirt',shoes:'ballet_flats'})}};
const START=[['Solitaire','dancer','f',26,'#5b3421','longcurls','#120c09','stage'],['Marquise','dancer','f',29,'#cd9670','wavy','#4a2413','stage'],['Baguette','dancer','f',24,'#8d5637','bob','#17100b','stage'],['Cabochon','dancer','f',31,'#a56b47','straight','#1c120c','stage'],['Briolette','dancer','f',27,'#dcab87','highpony','#5a1f14','stage'],
  ['Opaline','dancer','f',25,'#74442b','boxbraids','#0b0807','floor'],['Tourmaline','dancer','f',28,'#bb8059','longcurls','#34200f','floor'],['Yolanda','bar','f',34,'#8d5637','bob','#17100b','bar'],['Noor Castell','server','f',27,'#bb8059','bun','#1c110b','serve'],['Big Terrence','security','m',41,'#5b3421','buzz','#0f0b08','door'],['Ivo Brandt','security','m',36,'#dcab87','buzz','#34200f','room'],['DJ Parallax','dj','m',30,'#cd9670','twists','#2a1a10','dj'],['Priscilla','coat','f',45,'#dcab87','bun','#b9854a','coat']];
// a grown woman is never sent out with nothing on: something on top and something below, whatever the owner takes off
// at work everybody is covered: a dress or a suit, or something on top and something below. Underwear is not work clothes
export const NOT_WORK=['under','bra','thigh'];
// nor are swimwear, nightwear and anything you can see through
const NEVER=/swim|mesh|lace_(long|trousers)|slip$|robe|nightshirt|onesie|pj_|sleep/;
export const workwear=id=>{const w=WEAR[id];return !!w&&!NOT_WORK.includes(w.slot)&&(!['top','bottom','full'].includes(w.slot)||!NEVER.test(id)&&(/party|work|formal|everyday|gym/.test(w.tags)||!/swim|sleep/.test(w.tags)));};
export function decent(wear,g){const w=cleanWear(wear||{});for(const k of Object.keys(w))if(!workwear(w[k].id))delete w[k];if(!w.full){if(!w.top)w.top=g==='f'?{id:'bandeau_top',color:'#111114'}:{id:'tee',color:'#111114'};if(!w.bottom)w.bottom=g==='f'?{id:'mini_skirt',color:'#111114'}:{id:'jeans',color:'#111114'};}return w;}
export const fits=(id,g)=>{const w=WEAR[id];return !!w&&workwear(id)&&(w.cut==='any'||w.cut===g);};
export const grown=p=>!!p&&(p.age!=null?p.age>=18:!['baby','toddler','child','teen'].includes(p.stage));

export class ClubStaff{
  constructor(sim){this.sim=sim;this.on=new Set();}
  // ---- the save's corner: beside what nightSim.js keeps for the club
  get n(){const S=this.sim.s;let n=S.night;if(!n||typeof n!=='object'||Array.isArray(n))n=S.night={};if(!n.staff||this._ok!==n.staff)this.tidy(n);return n;}
  // a save that does not read right is put right, once, piece by piece: it never stops the game from opening, and what does read is kept
  tidy(n){const O=v=>!!v&&typeof v==='object'&&!Array.isArray(v),num=(v,d)=>Number.isFinite(v)?v:d,hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(v)?v:d,now=this.sim.now();n.till=Math.max(0,num(n.till,0));n.since=Math.min(now,num(n.since,now));if(!O(n.songs))n.songs={};n.out=Array.isArray(n.out)?n.out.filter(r=>O(r)&&r.who):[];
    let s=n.staff;try{if(!O(s)||!Array.isArray(s.list))throw 0;const had=s.list.length,seen=new Set();s.list=s.list.filter(p=>{if(!O(p)||typeof p.id!=='string'||seen.has(p.id)||!Object.hasOwn(ROLES,p.role)||typeof p.name!=='string'||!p.name)return false;seen.add(p.id);p.g=p.g==='m'?'m':'f';p.age=Math.max(ADULT,num(p.age,ADULT));p.i=num(p.i,9300);if(p.job!=='off'&&!ROLES[p.role].jobs.includes(p.job))p.job=ROLES[p.role].jobs[0];p.skin=hex(p.skin,'#8d5637');if(!O(p.hair))p.hair={id:p.g==='f'?'bob':'short',color:'#17100b'};if(p.did&&!O(p.did))delete p.did;let w=null;try{w=O(p.wear)&&Object.keys(p.wear).length?decent(p.wear,p.g):null;}catch(e){}p.wear=w||decent(p.role==='dancer'?FIT.dancer[0]:FIT[p.g][p.role],p.g);return true;});if(had&&!s.list.length)throw 0;
      s.seq=Math.max(num(s.seq,0),...s.list.map(p=>(parseInt(p.id.slice(1),10)||0)+1));s.shut=s.shut===true;s.cut=CUTS.includes(s.cut)?s.cut:30;s.out=Array.isArray(s.out)?s.out.filter(O):[];s.news=Array.isArray(s.news)?s.news.filter(x=>O(x)&&typeof x.text==='string'&&Number.isFinite(x.t)):[];const led=O(s.led)?s.led:{};s.led={};for(const d in led)if(Number.isFinite(+d)&&O(led[d])){const q=s.led[d]={};for(const k in led[d])if(Number.isFinite(led[d][k]))q[k]=led[d][k];}
    }catch(e){s=this.fresh();}n.staff=this._ok=s;}
  get s(){const s=this.n.staff;if(!LIVE.club)s.shut=false;return s;}
  // people on a night
  heads(){return LIVE.club?this.lines().heads:Math.round(crowdFor(this.night.s.fee));}
  get night(){const n=this.n;if(!this._n||this._n.s!==n){this._n=new NightSim(n,()=>this.sim.now());}this._n.book=LIVE.club?this:null;return this._n;}
  fresh(){const s={seq:0,list:[],shut:false,out:[],led:{},cut:30};for(const [name,role,g,age,skin,hair,hc,job] of START)s.list.push(this.make(s,{name,role,g,age,skin,hair,hc},job));return s;}
  make(s,c,job){const i=s.seq++,k=s.list.filter(q=>q.role===c.role).length;return {id:'c'+i,i:9300+i%90,name:c.name,role:c.role,g:c.g,age:Math.max(ADULT,Math.round(c.age)),skin:c.skin,hair:{id:c.hair,color:c.hc},job:job||ROLES[c.role].jobs[0],wear:decent(c.role==='dancer'?at(FIT.dancer,k):FIT[c.g][c.role],c.g),since:this.day()};}
  day(){return Math.floor(this.sim.now()/DAY);}
  save(what){this.sim.save();for(const f of this.on)f(what);}
  mine(who=this.sim.me){return who===OWNER;}
  list(){return this.s.list;}
  get(id){return this.s.list.find(q=>q.id===id)||null;}
  look(p){return cleanLook({sex:p.g,skin:p.skin,hair:p.hair,stubble:p.g==='m'?.3:0,oil:.35,outfits:{everyday:p.wear}});}
  open(hour){return crownIsOpen(hour)&&!this.s.shut;}
  no(text){return {ok:false,text};}
  // what happened in there, newest first: the last thirty things
  tell(text){this.s.news=[{t:this.sim.now(),text},...(this.s.news||[])].slice(0,30);}
  news(){return (this.s.news||[]).slice();}
  // ---- the owner's page
  assign(id,job){const p=this.get(id);if(!p)return this.no('Nobody by that name works here.');if(job!=='off'&&!ROLES[p.role].jobs.includes(job))return this.no(`${p.name} is ${ROLES[p.role].name.toLowerCase()}, not that.`);if(p.job===job)return {ok:true,text:`${p.name}: ${JOBS[job].do.toLowerCase()} already.`};
    if(job==='stage'&&this.at('stage').length>=STAGE)return this.no(`The stages hold ${STAGE}. Take somebody off first.`);p.job=job;p.home=0;this.save('job');return {ok:true,text:`${JOBS[job].icon} ${p.name}: ${JOBS[job].do.toLowerCase()}.`};}
  at(job){return this.s.list.filter(q=>q.job===job&&!this.sent(q));}
  // sent home by the owner: gone for tonight, back tomorrow on the same job
  sent(p){return p.home===this.day()&&p.home>0;}
  sendHome(id){const p=this.get(id);if(!p)return this.no('Nobody by that name works here.');if(this.sent(p))return this.no(`${p.name} has gone home already.`);p.home=this.day();this.tell(`🚪 ${p.name} went home early.`);this.save('leave');return {ok:true,text:`${p.name} is going home for tonight.`};}
  back(id){const p=this.get(id);if(!p)return this.no('Nobody by that name works here.');p.home=0;this.save('job');return {ok:true,text:`${p.name} is on the way back in.`};}
  dress(id,slot,item,color){const p=this.get(id);if(!p)return this.no('Nobody by that name works here.');const w={...p.wear};if(NOT_WORK.includes(slot))return this.no('That is not work clothes.');if(!item)delete w[slot];else{if(!WEAR[item]||WEAR[item].slot!==slot||!fits(item,p.g))return this.no('That does not fit.');w[slot]=color?{id:item,color}:{id:item};if(slot==='full'){delete w.top;delete w.bottom;}else if(slot==='top'||slot==='bottom')delete w.full;}
    p.wear=decent(w,p.g);this.save('wear');return {ok:true,text:item?`${p.name}: ${WEAR[item].label.toLowerCase()}.`:`${p.name} changed.`};}
  tint(id,slot,color){const p=this.get(id),q=p&&p.wear[slot];return q&&CLOTHS.includes(color)?this.dress(id,slot,q.id,color):this.no('Pick something to colour first.');}
  // four new faces a day for each kind of work
  asking(role){const d=this.day(),R=ROLES[role];if(!R)return [];const k0=Object.keys(ROLES).indexOf(role)*97;return Array.from({length:4},(_,k)=>{const r=n=>h32(d*31+k0+k*7+n*1009),g=role==='dancer'||r(1)%2?'f':'m',f=at(g==='f'?F:M,r(2)%12+k),name=role==='dancer'?f:f+' '+at(L,r(3));
      return {key:`${role}.${d}.${k}`,name,role,g,age:ADULT+r(4)%17,skin:at(['#dcab87','#cd9670','#bb8059','#a56b47','#8d5637','#74442b','#5b3421','#452719'],r(5)),hair:at(g==='f'?['longcurls','straight','wavy','bob','highpony','boxbraids','bun','ponytail']:['fade','twists','buzz','waves','short','locs'],r(6)),hc:at(['#0b0807','#1c110b','#34200f','#553318'],r(7))};}).filter((c,i,A)=>A.findIndex(q=>q.name===c.name)===i&&!this.s.list.some(q=>q.name===c.name));}
  hire(key){const [role]=String(key).split('.'),R=ROLES[role],c=R&&this.asking(role).find(q=>q.key===key);if(!c)return this.no('They took something else.');if(!grown(c)||c.age<ADULT)return this.no('Grown people only.');const n=this.s.list.filter(q=>q.role===role).length;if(n>=R.max)return this.no(`${R.max} ${R.name.toLowerCase()}${R.max>1?'s':''} is all there is room for.`);
    const job=role==='dancer'?(this.at('stage').length<STAGE?'stage':'floor'):role==='security'?(this.at('door').length?'room':'door'):R.jobs[0],p=this.make(this.s,c,job);this.s.list.push(p);this.tell(`🤝 ${p.name} was hired.`);this.save('hire');return {ok:true,p,text:`🤝 ${p.name} starts tonight: ${JOBS[job].do.toLowerCase()}, $${R.pay} a night.`};}
  letGo(id){const p=this.get(id);if(!p)return this.no('Nobody by that name works here.');this.s.list=this.s.list.filter(q=>q!==p);this.tell(`👋 ${p.name} was let go.`);this.save('go');return {ok:true,p,text:`${p.name} does not work here any more.`};}
  setOpen(on){this.tally();this.s.shut=!on;this.save('open');return {ok:true,text:on?'🔓 The Velvet Crown is open. Doors at seven.':'🔒 The Velvet Crown is closed until you open it again.'};}
  setCut(n){if(!CUTS.includes(+n))return this.no('Not a price on the list.');this.tally();this.s.cut=+n;this.save('cut');return {ok:true,text:`The house keeps ${n}% of a private dance.`};}
  // ---- a guest asked to leave stays out for the day
  bar(p){const d=this.day();this.s.out=[...this.s.out.filter(q=>q.day===d&&q.i!==p.i),{i:p.i,name:p.name,day:d}].slice(-60);this.tell(`🚪 ${p.name} was shown out.`);this.save('out');return {ok:true,text:`${p.name} is being shown out.`};}
  barred(i){const d=this.day();return this.s.out.some(q=>q.day===d&&q.i===i);}
  forgive(i){this.s.out=this.s.out.filter(q=>q.i!==i);this.save('out');return {ok:true,text:'They can come back in.'};}
  // ---- the money. One night, line by line, from who is working and the price at the door
  lines(day=this.day()){const n=(j)=>this.at(j).length,fee=this.night.s.fee,rent=RENT;if(this.s.shut)return {heads:0,in:{door:0,drinks:0,bottles:0,tips:0,dances:0},out:{wages:0,stock:0,rent,tax:0},net:-rent};
    const st=Math.min(STAGE,n('stage')),fl=n('floor'),sec=n('door')+n('room'),roll=.93+(h32(day)%1000)/1000*.14,draw=(.5+.07*st+.05*Math.min(1,n('dj'))+.05*Math.min(2,fl)+.03*cl(fl-2,0,3))*(sec?1:.75),gone=this.s.out.filter(q=>q.day===day).length,heads=Math.max(0,Math.round(crowdFor(fee)*draw*roll)-gone),serve=cl(.5+.3*n('bar')+.2*n('serve'),.2,1.2);
    const I={door:heads*fee,drinks:Math.round(heads*9*serve),bottles:Math.round(heads*5*serve),tips:st*35,dances:Math.round(fl*4*DANCE.one*this.s.cut/100*cl(1.45-this.s.cut*.015,.6,1.15))},O={wages:this.s.list.filter(p=>p.job!=='off'&&!this.sent(p)).reduce((a,p)=>a+ROLES[p.role].pay,0),stock:Math.round((I.drinks+I.bottles)*.35),rent,tax:Math.round(I.door*.2)};
    return {heads,in:I,out:O,net:Object.values(I).reduce((a,b)=>a+b,0)-Object.values(O).reduce((a,b)=>a+b,0)};}
  // nightSim.js asks this when it counts a night: the lines go in the ledger and the rest in the safe
  takings(day=this.day()){const L=this.lines(day);for(const k in L.in)this.log(k,L.in[k],day);for(const k in L.out)this.log(k,-L.out[k],day);this.led(day).heads=(this.led(day).heads||0)+L.heads;return L.net;}
  led(day=this.day()){const G=this.s.led,q=G[day]||(G[day]={});for(const k in G)if(+k<day-30)delete G[k];return q;}
  log(k,n,day){const q=this.led(day);q[k]=Math.round((q[k]||0)+n);}
  tally(){return this.night.tally();}
  // the night that is still running: its share of a night so far (it goes in the safe when the night is over)
  part(){const n=this.night.s;return cl((this.sim.now()-n.since)/DAY,0,1);}
  books(days=1){const d=this.day(),sum={in:{},out:{},heads:0,got:0,cost:0};for(const k in IN)sum.in[k]=0;for(const k in OUT)sum.out[k]=0;this.tally();for(let i=0;i<days;i++){const q=this.s.led[d-i];if(!q)continue;for(const k in IN)sum.in[k]+=q[k]||0;for(const k in OUT)sum.out[k]-=q[k]||0;sum.heads+=q.heads||0;}
    const f=this.part(),L=this.lines(d);for(const k in IN)sum.in[k]+=Math.round(L.in[k]*f);for(const k in OUT)sum.out[k]+=Math.round(L.out[k]*f);sum.heads+=Math.round(L.heads*f);sum.running=Math.round(L.net*f);sum.got=Object.values(sum.in).reduce((a,b)=>a+b,0);sum.cost=Object.values(sum.out).reduce((a,b)=>a+b,0);sum.net=sum.got-sum.cost;return sum;}
  bars(){const d=this.day(),out=[];for(let i=WEEK-1;i>=0;i--){const q=this.s.led[d-i]||{};let n=0;for(const k in IN)n+=q[k]||0;for(const k in OUT)n+=q[k]||0;out.push({day:d-i,net:n+(i?0:Math.round(this.lines(d).net*this.part()))});}return out;}
  take(k,n){n=Math.round(n);this.n.till=Math.max(0,(this.n.till||0)+n);this.log(k,n);if(n>0&&k!=='dances')this.tell(`${({tips:'💸 A tip on the stage',bottles:'🍾 Bottle service',drinks:'🍸 Drinks at the bar'})[k]||k}: $${n.toLocaleString('en-US')} for the house.`);}
  collect(who=this.sim.me){if(!this.mine(who))return this.no('The safe is not yours.');const n=this.night.collect();if(n)this.sim.pay(who,n);this.save('till');return {ok:n>0,n,text:n?`💵 $${n.toLocaleString('en-US')} out of the safe.`:'The safe is empty. Give it a night.'};}
  setFee(f){const ok=this.night.setFee(+f);this.save('fee');return ok?{ok,text:`$${f} at the door now.`}:this.no('Not a price on the list.');}
  // ---- a private dance (clubLive.js: off until the walk and the curtain have been seen working in the game): grown people only, at a price both say yes to. k: one | two | low (they may say no to a low one)
  ask(id,k,who=this.sim.me,{charm=0,roll=Math.random()}={}){if(!LIVE.club)return this.no('The booth is closed tonight.');const p=this.get(id),me=this.sim.person(who);if(!me||!grown(me))return this.no('Eighteen and over. No exceptions.');if(!p||p.role!=='dancer'||p.age<ADULT)return this.no('They do not do that.');if(p.job==='off'||this.sent(p)||this.s.shut)return this.no(`${p.name} is not working tonight.`);if((p.did||{}).day===this.day()&&p.did.n>=DONE)return this.no('“My feet are finished, love. Ask one of the others.”');const F1=this.sim.stand&&this.sim.stand.fame(who);if(F1&&F1.rep<-35)return this.no('“I read about you. No.”');const price=DANCE[k];if(!price)return this.no('Not a price on the list.');
    if(k==='low'&&roll>.3+charm*.06)return {ok:false,again:true,text:`“That is sweet. It is $${DANCE.one}, love.”`};if(this.sim.cash(who)<price)return this.no(`That is $${price} and you have $${this.sim.cash(who).toLocaleString('en-US')}.`);return {ok:true,price,songs:k==='two'?2:1,text:k==='low'?'“For you, all right. Just this once.”':'“Follow me.”'};}
  // after the curtain opens again: the money moves, the house has its cut
  danced(id,price,who=this.sim.me){if(!this.sim.spend(who,price))return this.no('Your money is gone.');const cut=Math.round(price*this.s.cut/100);this.take('dances',cut);const p=this.get(id);if(p){p.made=(p.made||0)+price-cut;p.did={day:this.day(),n:((p.did||{}).day===this.day()?p.did.n:0)+1};this.tell(`💃 ${p.name}, a private dance: $${price}, $${cut} for the house.`);}this.save('dance');return {ok:true,cut,text:`$${price}. The house keeps $${cut}.`};}
}
export const clubOf=sim=>sim._club||(sim._club=new ClubStaff(sim));
