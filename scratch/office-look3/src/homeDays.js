// What living costs (owner's Sims list, 2026-12-26: "sickness, old age and death, chores, bills, gardening"). Rules only: no three.js, no page (test-home-days.mjs).
// Everything is in life.s.sim.hd, part of the one save. Money here is the game's, pocket and bank (sim.js).
import {guard} from './moreTown.js';
export const DAY=864e5,HR=36e5;
const cl=(v,a,b)=>Math.max(a,Math.min(b,v));
// ---- being ill. hours of life it lasts untreated, what it does to the needs (times faster), how it spreads, what helps
export const ILL={
  cold:{name:'A cold',icon:'🤧',hours:52,drain:{energy:1.35,fun:1.2},catch:.10,help:['rest','soup','meds'],say:'sniffling and worn out'},
  flu:{name:'The flu',icon:'🤒',hours:84,drain:{energy:1.8,hunger:.8,fun:1.5,hygiene:1.3},catch:.16,help:['rest','soup','meds','doctor'],say:'burning up and shivering'},
  stomach:{name:'A stomach bug',icon:'🤢',hours:30,drain:{bladder:2.2,energy:1.4,hunger:1.3},catch:.14,help:['rest','soup','meds','doctor'],say:'not keeping much down'},
  food:{name:'Food poisoning',icon:'🤢',hours:18,drain:{bladder:2.6,energy:1.5},catch:0,help:['rest','meds','doctor'],say:'regretting that meal'},
  allergy:{name:'Allergies',icon:'🌼',hours:36,drain:{fun:1.25,energy:1.1},catch:0,help:['meds','shower'],say:'red-eyed and sneezing'},
  head:{name:'A bad headache',icon:'🤕',hours:9,drain:{fun:1.6,energy:1.2},catch:0,help:['rest','meds'],say:'squinting at the light'},
};
export const CURE={rest:{label:'Rest it off',cut:.22,gap:5},soup:{label:'Have some soup',cut:.16,gap:5},meds:{label:'Take medicine',cut:.34,gap:7,cost:14},doctor:{label:'See a doctor',cut:.8,gap:20,cost:120},shower:{label:'A long shower',cut:.2,gap:6}};
// ---- a home gets lived in. Each job: how fast it builds with every person in the house (per day, 0-1), minutes to do
export const CHORES={dishes:{label:'Wash up',icon:'🍽',rate:.30,mins:12,skill:null},trash:{label:'Take the trash out',icon:'🗑',rate:.24,mins:6},laundry:{label:'Do the laundry',icon:'🧺',rate:.17,mins:35},floors:{label:'Clean the floors',icon:'🧹',rate:.14,mins:25},bath:{label:'Scrub the bathroom',icon:'🧽',rate:.12,mins:25},yard:{label:'Mow and rake',icon:'🌿',rate:.08,mins:40}};
export const MAID=65;
// ---- what a home costs a week, off its price; power and water go up with the people in it
export const homeBill=(price,people=1,plots=0)=>{const p=Math.max(0,price||0);const tax=Math.round(p*.0035),power=Math.round(22+p*.0004+people*11),water=Math.round(9+people*6+plots*1.5),net=18;return{tax,power,water,net,total:tax+power+water+net};};
// ---- growing things: days to grow, how often it wants water (days), months it likes, what one plot gives and what it sells for
export const CROPS={tomato:{name:'Tomatoes',icon:'🍅',days:5,water:1,months:[4,5,6,7,8],gives:6,price:3,seed:4},pepper:{name:'Peppers',icon:'🫑',days:5,water:1,months:[4,5,6,7,8],gives:5,price:3,seed:4},corn:{name:'Sweetcorn',icon:'🌽',days:6,water:1.5,months:[4,5,6,7],gives:4,price:4,seed:5},lettuce:{name:'Lettuce',icon:'🥬',days:3,water:1,months:[2,3,4,8,9,10],gives:4,price:3,seed:3},carrot:{name:'Carrots',icon:'🥕',days:4,water:1.5,months:[2,3,4,7,8,9],gives:8,price:2,seed:3},collards:{name:'Collard greens',icon:'🥬',days:4,water:1.5,months:[2,3,8,9,10,11],gives:6,price:3,seed:3},pumpkin:{name:'Pumpkins',icon:'🎃',days:8,water:1.5,months:[5,6,7,8,9],gives:2,price:12,seed:6},strawberry:{name:'Strawberries',icon:'🍓',days:5,water:.8,months:[3,4,5],gives:10,price:2,seed:6},herbs:{name:'Herbs',icon:'🌿',days:2,water:1,months:[2,3,4,5,6,7,8,9],gives:5,price:2,seed:3},rose:{name:'Roses',icon:'🌹',days:7,water:1.5,months:[3,4,5,6,7,8,9],gives:6,price:6,seed:9}};
export const PLOTS=6;

export class HomeDays{
  // sim: sim.js's Sim. o: {season(): 0 spring .. 3 winter, month(): 0-11, price(home), homeName(home)}
  constructor(sim,o={}){this.sim=sim;this.o=o;}
  get s(){const S=this.sim.s;return S.hd||(S.hd={ill:{},imm:{},homes:{},passed:[],settings:{death:'mine'},t:0});}
  now(){return this.sim.now();}rand(){return this.sim.rand();}
  home(id){const H=this.s.homes;return H[id]||(H[id]={mess:Object.fromEntries(Object.keys(CHORES).map(k=>[k,.1])),bill:null,plots:[]});}
  folk(home){return Object.values(this.sim.s.people).filter(p=>p.home===home&&!p.gone);}
  // ---- ill
  ill(id){const q=this.s.ill[id];return q?{...ILL[q.kind],kind:q.kind,left:Math.max(0,(q.until-this.now())/HR),part:cl((q.until-this.now())/(ILL[q.kind].hours*HR),0,1),tried:q.tried||{}}:null;}
  fallIll(id,kind,why=''){if(!ILL[kind]||this.s.ill[id])return null;{const g=this.sim.more&&kind!=='food'?guard(this.sim.more,kind,id):1;if(g<1&&this.rand()>g)return null;}const imm=this.s.imm[id+':'+kind];if(imm&&this.now()<imm)return null;const h=ILL[kind].hours*(.8+this.rand()*.4);this.s.ill[id]={kind,t:this.now(),until:this.now()+h*HR,tried:{}};return this.sim.note(`${ILL[kind].icon} ${this.sim.name(id)} has ${ILL[kind].name.replace(/^A |^The /,m=>m.toLowerCase())}${why?' '+why:''}.`,id);}
  cures(id){const q=this.s.ill[id];if(!q)return [];return ILL[q.kind].help.map(k=>{const c=CURE[k],wait=(q.tried[k]||0)+c.gap*HR-this.now();return{k,label:c.label+(c.cost?` ($${c.cost})`:''),ok:!(q.tried[k]&&wait>0),wait:Math.max(0,wait/HR)};});}
  treat(id,k,payer=this.sim.me){const q=this.s.ill[id];if(!q)return{ok:false,text:`${this.sim.name(id)} is not ill.`};const c=CURE[k];if(!c||!ILL[q.kind].help.includes(k))return{ok:false,text:'That will not help with this.'};if(q.tried[k]&&this.now()<q.tried[k]+c.gap*HR)return{ok:false,text:`Too soon. Again in ${Math.ceil((q.tried[k]+c.gap*HR-this.now())/HR)} h.`};
    if(c.cost&&!this.sim.charge(payer,c.cost,k==='doctor'?'the doctor':'medicine'))return{ok:false,text:`That is $${c.cost} and there is not enough cash.`};q.tried[k]=this.now();q.until-=ILL[q.kind].hours*HR*c.cut;if(q.until<=this.now())return{ok:true,better:true,text:this.better(id)};this.sim.save();return{ok:true,text:`${this.sim.name(id)} feels a little better. About ${Math.ceil((q.until-this.now())/HR)} h to go.`};}
  better(id){const q=this.s.ill[id];if(!q)return '';delete this.s.ill[id];this.s.imm[id+':'+q.kind]=this.now()+(q.kind==='head'?1:12)*DAY;this.sim.life.addMoodlet&&this.sim.life.s.chars[id]&&this.sim.life.addMoodlet('better',id);return this.sim.note(`💪 ${this.sim.name(id)} is over ${ILL[q.kind].name.replace(/^A |^The /,m=>m.toLowerCase())}.`,id);}
  drain(id){const q=this.s.ill[id];return q?ILL[q.kind].drain:{};}
  // somebody well spends time close to somebody ill
  near(a,b){for(const [x,y] of [[a,b],[b,a]]){const q=this.s.ill[x];if(q&&!this.s.ill[y]&&this.rand()<ILL[q.kind].catch)return this.fallIll(y,q.kind,`after being around ${this.sim.name(x)}`);}return null;}
  // a meal: a poor cook can make somebody ill
  ate(id,quality=.8,spoiled=false){const o=spoiled?.45:quality<.35?.12:quality<.55?.03:0;return this.rand()<o?this.fallIll(id,'food'):null;}
  // ---- the house
  mess(home){const m=this.home(home).mess,v=Object.values(m);return{...m,all:v.reduce((a,b)=>a+b,0)/v.length};}
  messWord(home){const a=this.mess(home).all;return a<.15?'Spotless':a<.35?'Tidy':a<.6?'Lived in':a<.85?'A mess':'A health hazard';}
  chores(home){const m=this.home(home).mess;return Object.entries(CHORES).map(([k,c])=>({k,...c,much:m[k],need:m[k]>.25})).sort((a,b)=>b.much-a.much);}
  doChore(home,k,who=this.sim.me){const c=CHORES[k],h=this.home(home);if(!c)return{ok:false,text:'No such job.'};if(h.mess[k]<.06)return{ok:false,text:'That is done already.'};const was=h.mess[k];h.mess[k]=0;this.sim.stat(who,'chores',1);const p=this.sim.person(who);let extra='';if(p&&p.kid){p.kid.good=(p.kid.good||0)+1;extra=' A good habit, learned young.';}this.sim.save();return{ok:true,mins:Math.round(c.mins*(.5+was*.7)),text:`${c.icon} ${c.label}: done.${extra}`};}
  maid(home,payer=this.sim.me){if(!this.sim.charge(payer,MAID,'the cleaner'))return{ok:false,text:`The cleaner is $${MAID}.`};const m=this.home(home).mess;for(const k in m)if(k!=='yard')m[k]=0;this.sim.save();return{ok:true,text:`🧹 The cleaner has been: the house shines. $${MAID}.`};}
  used(home,k,by=.08){const m=this.home(home).mess;if(k in m)m[k]=cl(m[k]+by,0,1);}
  // ---- bills: one a week for each home somebody owns
  bill(home){return this.home(home).bill;}
  payBill(home,payer=this.sim.me){const h=this.home(home),b=h.bill;if(!b)return{ok:false,text:'Nothing owed.'};const how=this.sim.charge(payer,b.total,'the bills');if(!how)return{ok:false,text:`The bills are $${b.total} and there is not enough cash or card.`};h.bill=null;h.off=false;this.sim.save();return{ok:true,text:`🧾 Bills paid: $${b.total}${how==='card'?' on the credit card':''}.`};}
  // ---- old age: only for somebody he made or who was born here, unless he says everybody
  team(p){return !!(p.persona||/^actor:/.test(p.id)||(this.o.persona&&this.o.persona(p.id)));}
  mortal(p){if(this.team(p))return false;const m=this.s.settings.death;return p.stage==='elder'&&!p.gone&&(m==='all'?true:m==='mine'?p.canon===false:false);}
  setDeath(m){if(['off','mine','all'].includes(m))this.s.settings.death=m;this.sim.save();return this.s.settings.death;}
  span(p){if(p.span)return p.span;const f=(p.skills&&p.skills.fitness)||0;return p.span=Math.round(18+this.rand()*20+f*1.5);}
  pass(p,out=[]){const years=this.sim.years(p.id);p.gone={t:this.now(),years};const kin=this.sim.familyOf?this.sim.familyOf(p.id):null,heirs=this.heirs(p.id),cash=this.sim.acct&&this.sim.acct(p.id)!==p.id?0:this.sim.cash(p.id);if(cash){this.sim.s.cash[p.id]=0;if(this.sim.s.bank)this.sim.s.bank[p.id]=0;}const will=[];if(heirs.length&&cash>0){const each=Math.floor(cash/heirs.length);if(each>0)for(const h of heirs){this.sim.pay(h,each);will.push([h,each]);}}
    const kept=[];for(const q of this.sim.s.property||[])if(q.owners.includes(p.id)){q.owners=q.owners.filter(x=>x!==p.id);if(!q.owners.length&&heirs.length)q.owners=[heirs[0]];kept.push(q.kind);}this.sim.s.property=(this.sim.s.property||[]).filter(q=>q.owners.length);
    for(const [k,bd] of Object.entries(this.sim.s.bonds))if(k.split('|').includes(p.id)&&bd.stage!=='none'){const o=k.split('|').find(x=>x!==p.id);bd.widow=bd.stage;bd.stage='none';bd.livesTogether=false;this.grieve(o,'loss');}for(const h of heirs)this.grieve(h,'loss');delete this.s.ill[p.id];
    this.s.passed.push({id:p.id,name:p.name,years,t:this.now(),home:p.home,plot:this.s.passed.length,words:'',will,kept,funeral:null});out.push(this.sim.note(`🕊 ${p.name} passed away peacefully at ${years}.${will.length?` ${this.sim.name(will[0][0])} ${will.length>1?'and the family were':'was'} left $${will[0][1].toLocaleString('en-US')}${will.length>1?' each':''}.`:''} The Chapel can hold a service.`));return out;}
  grieve(id,m){if(this.sim.life.s.chars[id]&&this.sim.life.addMoodlet)this.sim.life.addMoodlet(m,id);}
  heirs(id){const P=this.sim.s.people,alive=q=>P[q]&&!P[q].gone;const sp=Object.entries(this.sim.s.bonds).filter(([k,b])=>b.stage==='married'&&k.split('|').includes(id)).map(([k])=>k.split('|').find(x=>x!==id)).filter(alive),kids=Object.values(P).filter(q=>(q.parents||[]).includes(id)&&!q.gone).map(q=>q.id);return [...new Set([...sp,...kids])];}
  funeral(id,words='',payer=this.sim.me){const g=this.s.passed.find(x=>x.id===id);if(!g)return{ok:false,text:'Nobody by that name.'};if(g.funeral)return{ok:false,text:'The service has been held.'};if(!this.sim.charge(payer,400,'the service'))return{ok:false,text:'A service and a stone are $400.'};g.funeral=this.now();g.words=String(words||'').slice(0,80);for(const h of this.heirs(id))this.grieve(h,'farewell');this.sim.save();return{ok:true,text:`🕊 The service for ${g.name}. The stone reads: ${g.name}${g.words?', '+g.words:''}.`};}
  // ---- the garden
  plots(home){return this.home(home).plots;}
  plant(home,i,crop,who=this.sim.me){const c=CROPS[crop],P=this.plots(home);if(!c||i<0||i>=PLOTS)return{ok:false,text:'Nowhere to plant that.'};if(P[i])return{ok:false,text:'Something is growing there.'};if(!this.sim.spend(who,c.seed))return{ok:false,text:`Seed is $${c.seed}.`};P[i]={crop,t:this.now(),wet:this.now(),grow:0,by:who};this.sim.save();return{ok:true,text:`${c.icon} ${c.name} planted.${this.inSeason(crop)?'':' It is not its season: slow going.'}`};}
  inSeason(crop){const m=this.o.month?this.o.month():new Date(this.now()).getMonth();return CROPS[crop].months.includes(m);}
  water(home,i=null){const P=this.plots(home);let n=0;(i===null?P.map((_,k)=>k):[i]).forEach(k=>{if(P[k]&&!P[k].dead){P[k].wet=this.now();n++;}});if(n)this.sim.save();return{ok:n>0,text:n?`💧 Watered ${n===1?'one bed':n+' beds'}.`:'Nothing to water.'};}
  stage(q){if(!q)return 'bare';if(q.dead)return 'dead';const g=q.grow/CROPS[q.crop].days;return g>=1?'ripe':g>.66?'full':g>.3?'half':g>.08?'sprout':'seed';}
  pick(home,i,who=this.sim.me){const P=this.plots(home),q=P[i];if(!q)return{ok:false,text:'Nothing there.'};if(q.dead){P[i]=null;this.sim.save();return{ok:true,cleared:true,text:'The dead plants are cleared out.'};}if(this.stage(q)!=='ripe')return{ok:false,text:`Not ready: about ${Math.max(1,Math.ceil(CROPS[q.crop].days-q.grow))} days.`};const c=CROPS[q.crop],n=Math.max(1,Math.round(c.gives*(.7+this.rand()*.5+(q.good||0)*.02)));P[i]=null;this.sim.stat(who,'grown',n);this.sim.save();return{ok:true,crop:q.crop,n,text:`${c.icon} ${n} ${c.name.toLowerCase()} picked.`};}
  // ---- time goes by (called with sim.tick)
  tick(){const s=this.s,now=this.now(),out=[];if(!s.t){s.t=now;s.week=Math.floor(now/(7*DAY));s.day=Math.floor(now/DAY);return out;}const dt=cl(now-s.t,0,30*DAY);if(dt<=0)return out;s.t=now;const d=dt/DAY,sim=this.sim,P=sim.s.people,winter=(this.o.season?this.o.season():3)===3,spring=(this.o.season?this.o.season():3)===0;
    for(const id of Object.keys(s.ill))if(now>=s.ill[id].until)out.push(this.better(id));
    // only the homes somebody he plays lives in, and at most a few surprises at a time
    const homes=this.homes();for(const h of homes){const H=this.home(h),n=Math.max(1,this.folk(h).length);if(!this.lived(h))continue;for(const k in CHORES)H.mess[k]=cl(H.mess[k]+CHORES[k].rate*d*Math.min(4,n)**.6,0,1);
      for(const q of H.plots){if(!q||q.dead)continue;const c=CROPS[q.crop],dry=(now-q.wet)/DAY;if(dry>c.water*4){q.dead=true;out.push(sim.note(`🥀 The ${c.name.toLowerCase()} dried out.`));continue;}const wetPart=cl((c.water*1.5*DAY-(now-dt-q.wet))/dt,0,1);if(this.stage(q)!=='ripe'){q.grow+=d*wetPart*(this.inSeason(q.crop)?1:.35);if(dry<c.water)q.good=(q.good||0)+d;if(q.grow>=c.days)out.push(sim.note(`${c.icon} The ${c.name.toLowerCase()} are ready to pick.`));}}}
    const wk=Math.floor(now/(7*DAY));if(s.week!==wk){if(s.week!=null)for(const q of this.owing()){const H=this.home(q.kind);if(this.o.price){const b=homeBill(this.o.price(q.kind),this.folk(q.kind).length||1,H.plots.filter(Boolean).length);if(H.bill){H.bill.total+=b.total+25;H.bill.late=(H.bill.late||0)+1;if(H.bill.late>=2&&!H.off){H.off=true;out.push(sim.note(`🔌 The power is off at ${this.o.homeName?this.o.homeName(q.kind):'home'}: $${H.bill.total} owed.`,q.owners[0]));}}else{H.bill={...b,t:now,late:0};out.push(sim.note(`🧾 The bills are in for ${this.o.homeName?this.o.homeName(q.kind):'home'}: $${b.total}.`,q.owners[0]));}}}s.week=wk;}
    const day=Math.floor(now/DAY);if(s.day!==day){if(s.day!=null){let n=0;for(const id of Object.keys(sim.life.s.chars)){const p=P[id];if(!p||p.gone||s.ill[id])continue;const N=(sim.life.s.chars[id].needs)||{},low=(N.hygiene??80)<20?1.8:1,tired=(N.energy??80)<20?1.6:1,dirty=1+this.mess(p.home).all;if(n<1&&this.rand()<.018*low*tired*dirty*(winter?1.8:1)){const r=this.rand(),k=spring&&r<.4?'allergy':r<.5?'cold':r<.68?'flu':r<.84?'stomach':'head',t=this.fallIll(id,k);if(t){out.push(t);n++;}}}
        for(const p of Object.values(P))if(this.mortal(p)){const left=this.span(p)-(p.stageDay||0);if(left<=3&&!p.warned){p.warned=1;out.push(sim.note(`👵 ${p.name} is slowing down. Spend some time with ${p.gender==='m'?'him':p.gender==='f'?'her':'them'}.`,p.id));}if(left<=0)this.pass(p,out);}}s.day=day;}
    return out.filter(Boolean);}
  // the homes that count: what is owned, and where the ones he plays live. Each has somebody the bills come to
  homes(){const hs=Object.values(this.sim.s.households||{});return [...new Set([...(this.sim.s.property||[]).filter(q=>!hs.some(h=>h.place===q.kind)).map(q=>q.kind),...Object.keys(this.sim.life.s.chars).map(id=>(this.sim.person(id)||{}).home).filter(Boolean)])];}
  owing(){const hs=Object.values(this.sim.s.households||{}),P=(this.sim.s.property||[]).filter(q=>!hs.some(h=>h.place===q.kind)),out=[...P];for(const id of Object.keys(this.sim.life.s.chars)){const h=(this.sim.person(id)||{}).home,hq=(this.sim.s.households||{})[h];if(hq&&!hq.place)continue;if(h&&!out.some(q=>q.kind===h))out.push({kind:h,owners:[id]});}return out;}
  lived(home){return Object.keys(this.sim.life.s.chars).some(id=>(this.sim.person(id)||{}).home===home)||(this.sim.s.property||[]).some(q=>q.kind===home);}
}
