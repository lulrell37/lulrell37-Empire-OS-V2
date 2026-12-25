// Stephanie's shop (src/robots.js): the money really moves from the buyer to her, robots arrive once, the city buys, nothing touches real money.
import {buy,tickShop,books,robotsIn,shopState,MODELS,DELIVERY,GAP} from './src/robots.js';
let bad=0,n=0;const ok=(c,t)=>{n++;if(!c){bad++;console.log('FAIL',t);}};
const mk=cash=>{let T=1e12;return{s:{cash:{tarell:cash}},t:d=>{T+=d;},now:()=>T,cash(w){return this.s.cash[w]||0;},pay(w,a){this.s.cash[w]=(this.s.cash[w]||0)+a;},charge(w,a){if(this.cash(w)<a)return false;this.pay(w,-a);return'cash';},person:id=>({name:id}),saves:0,save(){this.saves++;}};};
const s=mk(5000);tickShop(s,()=>.5);
let r=buy(s,{who:'tarell',home:'tarell',modelId:'helper',finishId:'black'});ok(r.ok&&s.cash('tarell')===2600,'buyer pays');ok(s.cash('stephanie')===1300,'she is paid, less what it cost to build');
ok(!robotsIn(s,'tarell').length,'not there yet');s.t(DELIVERY+1);ok(tickShop(s,()=>.5).length===1&&robotsIn(s,'tarell').length===1,'delivered');ok(tickShop(s,()=>.5).length===0,'announced once');ok(!robotsIn(s,'dion').length,'only at the buyer\'s home');
r=buy(s,{who:'tarell',home:'tarell',modelId:'butler'});ok(!r.ok&&s.cash('tarell')===2600&&s.cash('stephanie')===1300,'cannot afford = nothing moves');ok(!buy(s,{who:'tarell',home:'tarell',modelId:'zzz'}).ok,'unknown model');ok(!buy(s,{who:'stephanie',home:'mansion',modelId:'helper'}).ok,'not from herself');
const before=s.cash('stephanie');s.t(30*864e5);tickShop(s,()=>.6);const b=books(s);ok(b.sold===13&&s.cash('stephanie')>before,'the city bought, at most 12 after a month');ok(b.income-b.profit>0&&b.last.length===8,'books');
s.t(GAP[1]);for(let i=0;i<400;i++){s.t(GAP[1]);tickShop(s,Math.random);}ok(robotsIn(s,'tarell').length===1,'his robot is never dropped from the list');ok(shopState(s).orders.length<=62,'list stays short');
const j=mk(1e6);for(let i=0;i<4;i++)buy(j,{who:'tarell',home:'tarell',modelId:'helper'});ok(!buy(j,{who:'tarell',home:'tarell',modelId:'helper'}).ok,'four a home');
const w=mk(0);w.s.robots='junk';ok(tickShop(w,()=>.5).length===0&&w.s.robots.orders.every(o=>o.gift),'a broken save is repaired');ok(MODELS.every(m=>m.price>m.build),'every sale makes her money');
console.log(bad?`${bad} of ${n} FAILED`:`ALL PASS (${n})`);process.exit(bad?1:0);
