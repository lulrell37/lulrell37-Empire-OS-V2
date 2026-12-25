// The crews, what they sell, their corners and their beef, and habits (owner, 2026-12-22: "specific to a certain product", "form on their own as NPCs",
// "if gangs sell the same thing they beef, or if something happened between them"; REQUESTS.md). Numbers and names only: a product is a price, a
// demand, a heat and a mood. Nothing here, or anywhere in the game, says how any of it is made. Grown-ups only: nobody under 18 joins, buys, sells or uses.
const cl=(v,a=0,b=100)=>Math.max(a,Math.min(b,v)),r2=v=>Math.round(v*100)/100;
// buy = what a unit costs him from the crew's own supply, sell = on the corner, heat = what one sale adds, need = how fast a regular comes back (days)
export const PRODUCTS={
  weed:{name:'Weed',icon:'🌿',buy:8,sell:[15,30],heat:.4,need:1.5,want:.34,mood:'Mellow'},
  cocaine:{name:'Cocaine',icon:'❄️',buy:42,sell:[70,130],heat:1.4,need:1,want:.12,mood:'Wired'},
  meth:{name:'Meth',icon:'🧊',buy:30,sell:[45,95],heat:1.7,need:.7,want:.07,mood:'Racing'},
  pills:{name:'Pills',icon:'💊',buy:14,sell:[25,55],heat:.9,need:1.2,want:.16,mood:'Floating'},
  lsd:{name:'LSD',icon:'🌀',buy:9,sell:[18,40],heat:.6,need:4,want:.06,mood:'Seeing colours'},
  mushrooms:{name:'Mushrooms',icon:'🍄',buy:12,sell:[22,45],heat:.5,need:4,want:.06,mood:'Dreamy'}};
// corners of the city (numbers only; gangPlay.js finds the nearest real pavement)
export const CORNERS=[{id:'garage',name:'the garage alley',at:[70,-70]},{id:'river',name:'Riverside steps',at:[-60,96]},{id:'east',name:'East Avenue',at:[120,20]},{id:'studio',name:'the Studio block',at:[-44,-20]},{id:'court',name:'the Courthouse side',at:[-110,-90]},
  {id:'market',name:'Market Street',at:[20,60]},{id:'midtown',name:'Midtown stop',at:[110,-250]},{id:'general',name:'General Avenue',at:[80,-330]}];
const m=(name,nerve,skill,loyal,id)=>({name,nerve,skill,loyal,...(id?{id}:{}),job:null});
const own=q=>({...q,own:true});   // the ones he named never walk away
const FIRST=['Rell','Juice','Tay','Quan','Boogie','Smoke','Nino','Dash','Rico','Vee','Jax','Kilo','Tone','Mars','Bishop','Loc','Zay','Duke','Omar','Fitz','Cruz','Remy'],CREW=['Northside','Eastline','Harbor Boys','Block Seven','Red Door','Old Mill','Union Street','Lowlands','Glasshouse','Terrace'],COL=['#c0392b','#2e86c1','#d4ac0d','#28b463','#af7ac5','#e67e22','#17a589','#ec407a'];
export const blankGangs=day=>({v:1,day,seq:1,news:[],sales:0,regulars:{},gangs:{
  lyman:{id:'lyman',name:"Kobe's crew",color:'#6a3fb0',boss:m('Kobe',85,85,100,'koby'),members:[m('Shad',70,60,88),m('Moose',88,45,92),m('D-Roc',62,72,76),m('T',55,66,80)].map(own),products:['weed','cocaine'],corners:['garage','east','river'],cash:18500,heat:12},
  reynolds:{id:'reynolds',name:"Mook's crew",color:'#8a1f1f',boss:m('Mook',82,74,100,'mook'),members:[m('T-Bone',84,50,80),m('Slim',52,78,70),m('Dre',66,60,74),m('Monty',58,55,82)].map(own),products:['pills'],corners:['court','midtown'],cash:13200,heat:16}},
  beef:{'lyman|reynolds':{v:62,why:["One of Mook's was killed back when Dion ran the crew"]}}});
export const pair=(a,b)=>[a,b].sort().join('|');
export class Gangs{
  // s = the life sim's state; people = () => grown street people who could join; rand
  constructor(s,{rand=Math.random,save=()=>{},day=()=>0}={}){Object.assign(this,{s,rand,save,dayOf:day});if(!s.gangs||s.gangs.v!==1)s.gangs=blankGangs(day());this.g=s.gangs;}
  list(){return Object.values(this.g.gangs);}
  of(id){return this.g.gangs[id]||null;}
  beef(a,b){return this.g.beef[pair(a,b)]||{v:0,why:[]};}
  anger(a,b,n,why){if(a===b||!this.of(a)||!this.of(b))return 0;const k=pair(a,b),q=this.g.beef[k]||(this.g.beef[k]={v:0,why:[]});q.v=r2(cl(q.v+n));if(why&&n>0&&!q.why.includes(why))q.why=[...q.why,why].slice(-4);return q.v;}
  level(a,b){const v=this.beef(a,b).v;return v>=80?'war':v>=55?'beef':v>=25?'cold':'fine';}
  holder(corner){return this.list().find(g=>g.corners.includes(corner))||null;}
  power(g){return g.members.reduce((a,q)=>a+q.nerve*.6+q.skill*.4,g.boss.nerve*.8+g.boss.skill*.6)/100+Math.min(3,g.cash/20000);}
  say(t){this.g.news.unshift({day:this.g.day,t});this.g.news.length=Math.min(this.g.news.length,30);return t;}
  // ---- a day in the streets, whether he is there or not
  tick(day=this.dayOf()){const out=[];let n=0;while(this.g.day<day&&n++<14){this.g.day++;out.push(...this.oneDay());}if(this.g.day<day)this.g.day=day;if(n)this.save();return out;}
  oneDay(){const R=this.rand,out=[],G=this.list(),say=t=>out.push(this.say(t));
    for(const g of G){let made=0;for(const c of g.corners)for(const p of g.products){const d=PRODUCTS[p],rival=G.some(o=>o!==g&&o.products.includes(p)&&o.corners.length);made+=(4+g.members.length)*d.want*10*((d.sell[0]+d.sell[1])/2-d.buy)*(rival?.6:1)*(.7+.6*R())/g.products.length;}
      const pay=g.members.length*45+g.cash*.012;g.cash=Math.max(0,Math.round(g.cash+made/2-pay));g.heat=r2(cl(g.heat*.9+g.corners.length*.8));if(g.cash<=0)for(const q of g.members)q.loyal=cl(q.loyal-6);else for(const q of g.members)q.loyal=cl(q.loyal+.6);
      const gone=g.members.filter(q=>q.loyal<18&&!q.own);if(gone.length&&!g.his){g.members=g.members.filter(q=>q.loyal>=18||q.own);say(`${gone[0].name} walked away from ${g.name}.`);}
      if(g.members.length<4+g.corners.length&&g.cash>6000&&R()<.3&&!g.his){const q=this.newName(g);g.members.push(m(q,40+Math.round(R()*45),35+Math.round(R()*45),60));g.cash-=500;say(`${q} is running with ${g.name} now.`);}}
    for(let i=0;i<G.length;i++)for(let j=i+1;j<G.length;j++){const a=G[i],b=G[j],same=a.products.filter(p=>b.products.includes(p));if(same.length)this.anger(a.id,b.id,3.2*same.length,`Both of them sell ${PRODUCTS[same[0]].name.toLowerCase()}`);else this.anger(a.id,b.id,-.7);
      const lv=this.level(a.id,b.id),x=R();if(lv==='beef'&&x<.18){const [w,l]=R()<this.power(a)/(this.power(a)+this.power(b))?[a,b]:[b,a],n=Math.min(l.cash,400+Math.round(R()*1800));l.cash-=n;w.cash+=n;this.anger(a.id,b.id,6,`${w.name} stuck up one of ${l.name}`);say(`${w.name} stuck up one of ${l.name}: $${n} gone.`);}
      else if(lv==='war'&&x<.3){const [w,l]=R()<this.power(a)/(this.power(a)+this.power(b))?[a,b]:[b,a];w.heat=cl(w.heat+14);l.heat=cl(l.heat+10);if(l.corners.length>1&&R()<.6){const c=l.corners.pop();w.corners.push(c);this.anger(a.id,b.id,5,`${w.name} took ${CORNERS.find(q=>q.id===c).name}`);say(`Shots on ${CORNERS.find(q=>q.id===c).name}. It belongs to ${w.name} now.`);}else{const h=l.members[Math.floor(R()*l.members.length)];if(h){h.hurt=this.g.day+4;say(`${h.name} of ${l.name} is in Empire General after last night.`);}this.anger(a.id,b.id,-14);}}}
    // a crew too small and broke is swallowed or breaks up; the two families never vanish
    for(const g of this.list())if(!['lyman','reynolds'].includes(g.id)&&!g.his&&(!g.members.length||g.cash<=0&&R()<.25)){delete this.g.gangs[g.id];for(const k of Object.keys(this.g.beef))if(k.split('|').includes(g.id))delete this.g.beef[k];say(`${g.name} fell apart.`);}
    if(this.list().filter(g=>!g.his).length<6&&R()<.07){const g=this.form();if(g)say(`A new crew is out there: ${g.name}, selling ${g.products.map(p=>PRODUCTS[p].name.toLowerCase()).join(' and ')} on ${g.corners.length?CORNERS.find(c=>c.id===g.corners[0]).name:'no corner yet'}.`);}
    return out;}
  newName(){const used=new Set(this.list().flatMap(g=>[g.boss.name,...g.members.map(q=>q.name)])),f=FIRST.filter(n=>!used.has(n));return f.length?f[Math.floor(this.rand()*f.length)]:'Lil '+FIRST[Math.floor(this.rand()*FIRST.length)];}
  // a crew that starts by itself, mostly on something nobody near sells
  form(){const R=this.rand,free=CORNERS.filter(c=>!this.holder(c.id)),names=CREW.filter(n=>!this.list().some(g=>g.name===n));if(!names.length||!free.length)return null;const taken=new Set(this.list().flatMap(g=>g.products)),open=Object.keys(PRODUCTS).filter(p=>!taken.has(p)),pick=L=>L[Math.floor(R()*L.length)];
    const p=open.length&&R()<.75?pick(open):pick(Object.keys(PRODUCTS)),id='g'+this.g.seq++,col=COL.filter(c=>!this.list().some(g=>g.color===c)),g=this.g.gangs[id]={id,name:pick(names),color:pick(col.length?col:COL),boss:m('',60+Math.round(R()*30),45+Math.round(R()*40),100),members:[],products:[p],corners:[pick(free).id],cash:2500,heat:4};
    g.boss.name=this.newName();for(let i=0;i<2;i++)g.members.push(m(this.newName(),40+Math.round(R()*40),35+Math.round(R()*40),65));return g;}
  // ---- he plays it: Kobe runs Kobe's crew, Mook his; anybody else grown can start one (product of his choice)
  his(who){return this.list().find(g=>g.boss.id===who)||null;}
  start(who,person,name,product,color=COL[4]){if(!person||!['youngadult','adult','elder'].includes(person.stage))return {ok:false,text:'Not a kid.'};if(this.his(who))return {ok:false,text:'He runs a crew already.'};if(!PRODUCTS[product])return {ok:false,text:'Pick a product.'};
    const id='p_'+who;this.g.gangs[id]={id,his:true,name:String(name||`${person.name}'s crew`).slice(0,28),color,boss:m(person.name,70,55,100,who),members:[],products:[product],corners:[],cash:0,heat:2};
    for(const g of this.list())if(g.id!==id&&g.products.includes(product))this.anger(id,g.id,20,`Both of them sell ${PRODUCTS[product].name.toLowerCase()}`);this.save();return {ok:true,g:this.of(id),text:this.say(`${this.of(id).name} is on the street.`)};}
  add(gid,p){const g=this.of(gid);if(!g||!PRODUCTS[p]||g.products.includes(p))return false;if(g.products.length>=2)return false;g.products.push(p);for(const o of this.list())if(o!==g&&o.products.includes(p))this.anger(g.id,o.id,15,`Both of them sell ${PRODUCTS[p].name.toLowerCase()}`);this.save();return true;}
  recruit(gid,p,ask=0){const g=this.of(gid);if(!g||p.age<18||g.members.length>=10)return {ok:false,text:'No.'};const nerve=Math.round((p.nerve??.5)*100),ok=this.rand()<.2+nerve/220+ask*.03;if(!ok)return {ok:false,text:'That is not for me.'};g.members.push(m(p.name,nerve,40,58));this.save();return {ok:true,text:`${p.name} is in.`};}
  // put somebody to work: a corner to stand on, a stick-up, or beside him
  send(gid,i,job,where=null){const g=this.of(gid),q=g&&g.members[i];if(!q)return {ok:false,text:'Nobody by that name.'};if(q.hurt>this.g.day)return {ok:false,text:`${q.name} is still in the hospital.`};
    if(job==='corner'){const h=this.holder(where);if(h&&h!==g){this.anger(g.id,h.id,16,`${g.name} is on ${CORNERS.find(c=>c.id===where).name}`);q.job={job,where};this.save();return {ok:true,rival:h.id,text:`${q.name} is on ${CORNERS.find(c=>c.id===where).name}. ${h.name} will not like that.`};}if(!h)g.corners.push(where);q.job={job,where};this.save();return {ok:true,text:`${q.name} has ${CORNERS.find(c=>c.id===where).name}.`};}
    if(job==='rob'){const win=this.rand()<.35+q.skill/220+q.nerve/400,n=win?200+Math.round(this.rand()*900):0;g.cash+=n;g.heat=cl(g.heat+(win?5:9));if(!win){q.hurt=this.g.day+1;q.loyal=cl(q.loyal-8);}q.job=null;this.save();return {ok:win,cash:n,text:win?`${q.name} came back with $${n}.`:`${q.name} got picked up. He is out tomorrow.`};}
    q.job={job:'with'};this.save();return {ok:true,text:`${q.name} is right behind you.`};}
  pay(gid,i,n){const g=this.of(gid),q=g&&g.members[i];if(!q||g.cash<n)return false;g.cash-=n;q.loyal=cl(q.loyal+n/40);this.save();return true;}
  peace(a,b,by=''){const v=this.beef(a,b).v,ok=this.rand()<(by==='dion'?.75:.45)-(v>85?.2:0);this.anger(a,b,ok?-(35+this.rand()*25):6,ok?'':'The sit-down went bad');this.save();return ok;}
  // ---- a sale to somebody on the street, in person. ask = the price he names. q = {act: buy|haggle|no|report|cop, price}
  buyer(p){return p.buys||(p.buys=(()=>{const x=((p.i*2654435761)>>>0)/4294967296;let a=0;for(const [k,d] of Object.entries(PRODUCTS)){a+=d.want;if(x<a)return k;}return 'none';})());}
  offer(p,product,ask,{skill=0,charm=0}={}){const d=PRODUCTS[product],R=this.rand;if(!d||p.age<18||p.police)return {act:p.police?'cop':'no',text:p.police?'You are under arrest.':'No.'};const key=p.name+'#'+p.i,reg=this.g.regulars[key],likes=this.buyer(p)===product||reg&&reg.p===product;
    if(!likes){const x=R();return x<.05-skill*.004?{act:'cop',text:'Police. Do not move.'}:x<.2?{act:'report',text:'Are you serious? I am calling somebody.'}:{act:'no',text:'I do not do that.'};}
    if(reg&&this.g.day-reg.day<d.need)return {act:'no',text:'I am good for now. Catch me later.'};
    const fair=d.sell[0]+(d.sell[1]-d.sell[0])*(.35+.1*Math.min(4,(reg&&reg.n)||0)),top=Math.min(d.sell[1]*1.1,fair*(1.12+charm*.03));if(ask<=fair)return {act:'buy',price:ask,text:'Yeah. All right.'};if(ask<=top||R()<.3)return {act:'haggle',price:Math.round(fair),text:`I will give you $${Math.round(fair)}.`};return {act:'no',text:'You are dreaming.'};}
  sold(p,product,price,n=1){const key=p.name+'#'+p.i,q=this.g.regulars[key]||(this.g.regulars[key]={p:product,n:0});q.day=this.g.day;q.n++;this.g.sales+=n;const L=Object.entries(this.g.regulars);if(L.length>60)delete this.g.regulars[L.sort((a,b)=>a[1].day-b[1].day)[0][0]];this.save();return price*n;}
}
// ---- habits. Each kind has its own meter 0-100; it falls by itself; the higher it has been the more it is missed. Anyone 18+
export const SMOKES={cigarette:{name:'Cigarette',icon:'🚬',price:1,mins:4,hook:5,ease:14,want:1.1,cough:1},cigar:{name:'Cigar',icon:'🚬',price:14,mins:14,hook:2,ease:18,want:.4,cough:.5},weed:{name:'Joint',icon:'🌿',price:12,mins:8,hook:2.4,ease:26,want:.5,cough:.5,hungry:18},hookah:{name:'Hookah',icon:'💨',price:18,mins:20,hook:1.6,ease:20,want:.35,cough:.4}};
const grown=p=>!!p&&['youngadult','adult','elder'].includes(p.stage);
export class Habits{
  constructor(s,{save=()=>{},now=()=>0}={}){this.s=s;this.save=save;this.now=now;if(!s.habits||typeof s.habits!=='object')s.habits={koby:{weed:{v:46,t:0}},stephanie:{weed:{v:38,t:0}}};}
  of(who){return this.s.habits[who]||(this.s.habits[who]={});}
  // hours is game hours. Falls slowly; quitting with help falls faster
  at(who,k){const q=this.of(who)[k];if(!q)return 0;const h=Math.max(0,(this.now()-(q.t||this.now()))/36e5);return cl(q.v-h*(q.quit?.55:.18)*(q.help?1.5:1));}
  craving(who,k){const q=this.of(who)[k];if(!q)return 0;const v=this.at(who,k);if(v<20)return 0;const h=(this.now()-(q.t||this.now()))/36e5;return cl((h*SMOKES[k].want*6)*(v/60)-(q.help?18:0));}
  // light one: how much it relaxes him (less as he gets used to it), cough
  smoke(who,person,k,{withFriend=false}={}){const d=SMOKES[k];if(!d||!grown(person))return {ok:false,text:'Nobody under 18.'};const v=this.at(who,k),q=this.of(who)[k]||(this.of(who)[k]={});const ease=Math.round(d.ease*(1-v/180));Object.assign(q,{v:r2(cl(v+d.hook)),t:this.now(),quit:0,help:0,n:(q.n||0)+1});this.save();return {ok:true,ease,fun:withFriend?12:5,social:withFriend?22:0,friend:withFriend?3:0,hungry:d.hungry||0,cough:d.cough*(q.v/100),mood:v>60?'Needed that':'Relaxed'};}
  quit(who,k,help=null){const q=this.of(who)[k];if(!q)return false;q.v=r2(this.at(who,k));q.t=this.now();q.quit=1;q.help=help?1:0;this.save();return true;}
  clean(who,k){return !!(this.of(who)[k]&&this.of(who)[k].quit&&this.at(who,k)<5);}}
