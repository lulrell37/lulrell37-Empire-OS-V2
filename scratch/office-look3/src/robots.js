// S.T.E.P.H.A.N.I.E.'s robots (owner, 2026-12-22: "Stephanie is a manufacturer and sells them"; "we need a way people can purchase robots and pay stephanie").
// He buys one from her in person or from the phone's Robots app; the money leaves his Empire City cash (or the game's credit card) and lands in hers. The rest of
// the city buys too. GAME MONEY ONLY: his real pocket and bank are never read or changed. Everything lives in sim.s.robots. No drawing here (test-robots.mjs).
export const MODELS=[
  {id:'helper',name:'House helper',price:2400,build:1100,can:['drink','clean'],line:'Brings drinks and clears the plates.'},
  {id:'chef',name:'House helper that cooks',price:4200,build:1900,can:['drink','food','clean'],line:'All that, and it brings you dinner.'},
  {id:'butler',name:'Butler',price:6800,build:2900,can:['drink','food','clean','follow'],line:'The one Dion has. It does everything and goes where you go.'}];
export const FINISHES=[{id:'pearl',name:'Pearl',hex:null},{id:'black',name:'Black',hex:0x0b0b0d,rough:.22},{id:'navy',name:'Navy',hex:0x14233f,rough:.3},{id:'wine',name:'Wine red',hex:0x4a0f1a,rough:.3}];
export const model=id=>MODELS.find(m=>m.id===id)||null,finish=id=>FINISHES.find(f=>f.id===id)||FINISHES[0];
export const DELIVERY=3*60e3,GAP=[2*36e5,7*36e5],MAKER='stephanie',KEEP=60;
// who else in the city buys, and what suits them
const CITY=['The hospital','The mall','The university','The airport lounge','A family in the Suburbs','A penthouse downtown','A restaurant downtown','A house in Empire Hills','The high school kitchen','A shop on Main Street'];
const usd=n=>'$'+Math.round(n).toLocaleString();
export function shopState(sim){const s=sim.s;let r=s.robots;if(!r||typeof r!=='object'||Array.isArray(r))r=s.robots={};if(!Array.isArray(r.orders))r.orders=[];for(const k of ['sold','income','cost','n'])if(!Number.isFinite(r[k]))r[k]=0;if(!Number.isFinite(r.next))r.next=0;
  // DeAndre and Payton have one from Stephanie (owner, 2026-12-25): there from the start, once, and never in her sales
  if(!r.forDeandre){r.forDeandre=1;r.orders.push({id:'rb-deandre',model:'butler',finish:'pearl',paid:0,gift:true,at:0,who:'deandre',home:'apt_deandre',due:0,here:true});}return r;}
// one sale: the buyer has already paid; the price goes to her, what it cost her to build comes out
function sale(sim,m,o){const r=shopState(sim);r.sold++;r.income+=m.price;r.cost+=m.build;sim.pay(MAKER,m.price-m.build);const row={id:'rb'+(++r.n),model:m.id,paid:m.price,at:sim.now(),...o};r.orders.push(row);
  // the city's old orders make room; the ones standing in somebody's home never do
  while(r.orders.filter(q=>!q.home).length>KEEP)r.orders.splice(r.orders.findIndex(q=>!q.home),1);return row;}
export function buy(sim,{who,home,modelId,finishId}){const m=model(modelId);if(!m)return{ok:false,text:'No such robot.'};if(who===MAKER)return{ok:false,text:'They are yours already.'};
  if(shopState(sim).orders.filter(o=>o.home===home).length>=4)return{ok:false,text:'Four robots is all one home has room for.'};
  const how=sim.charge(who,m.price,'a robot from Stephanie');if(!how)return{ok:false,text:`That one is ${usd(m.price)}. You have ${usd(sim.cash(who))} and the card will not cover the rest.`};
  const o=sale(sim,m,{who,home,finish:finish(finishId).id,due:sim.now()+DELIVERY,here:false});sim.save();return{ok:true,how,order:o,text:`${usd(m.price)} ${how==='card'?'on the credit card':'paid'} to Stephanie. The ${m.name.toLowerCase()} will be at the house in about three minutes.`};}
// deliveries that arrive, and what the city bought meanwhile (at most a dozen after a long absence). Returns the lines to show.
export function tickShop(sim,rand=Math.random){const r=shopState(sim),now=sim.now(),out=[];let dirty=false;
  for(const o of r.orders)if(o.home&&!o.here&&now>=o.due){o.here=true;dirty=true;out.push({to:o.who,order:o,text:`🤖 Your ${model(o.model)?model(o.model).name.toLowerCase():'robot'} is at the house. Tap it to tell it what to do.`});}
  const gap=()=>GAP[0]+rand()*(GAP[1]-GAP[0]);if(!r.next||r.next>now+GAP[1]){r.next=now+gap();dirty=true;}
  let k=0;while(now>=r.next&&k++<12){const q=rand(),m=MODELS[q<.5?0:q<.82?1:2];sale(sim,m,{buyer:CITY[Math.floor(rand()*CITY.length)%CITY.length],at:r.next});r.next+=gap();dirty=true;}
  if(now>=r.next)r.next=now+gap();if(dirty)sim.save();return out;}
export const robotsIn=(sim,home)=>shopState(sim).orders.filter(o=>o.home===home&&o.here);
export function books(sim){const r=shopState(sim),day=sim.now()-864e5,t=r.orders.filter(o=>o.at>=day);return{sold:r.sold,income:r.income,profit:r.income-r.cost,cash:sim.cash(MAKER),today:t.length,last:r.orders.filter(o=>!o.gift).reverse().slice(0,8).map(o=>({name:(model(o.model)||{}).name||'Robot',paid:o.paid,at:o.at,by:o.buyer||(sim.person(o.who)||{}).name||'You'}))};}
// the phone app and buying from her in person ask the same three things: which one, which color, pay
export const offers=()=>MODELS.map(m=>({...m,label:`${m.name} · ${usd(m.price)}`}));
export {usd};
