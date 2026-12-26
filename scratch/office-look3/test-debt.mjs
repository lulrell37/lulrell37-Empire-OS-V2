// node test-debt.mjs : debt and trimesters (owner 2026-12-17: "you can acquire debt, trimesters like the sims"). Pure logic.
import {Sim, LOANS} from './src/sim.js';import {Life} from './src/life.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
let now=Date.UTC(2026,11,17,12);const DAY=864e5;
const mk=()=>{const life=new Life({get:async()=>null,put:async()=>({})},()=>{});life.save=()=>{};life.touch=()=>{};return new Sim(life,{rand:()=>.5,now:()=>now});};
const s=mk();const me=s.me;s.s.cash[me]=100;
ok(s.credit()===680&&s.debtTotal()===0,'starts with no debt, credit 680');
let r=s.borrow('card',400);ok(r.ok&&s.cash()===500&&s.debtTotal()===400,'borrow $400 on the card: '+r.text);
ok(!s.borrow('card',99999).ok,'the card has a limit');
r=s.borrow('bank',2000);ok(r.ok&&s.debtTotal()===2400,'a bank loan at a fair score');
s.tick();now+=DAY;s.tick();ok(s.debtTotal()<2400+20&&s.cash()<2500,'a day later: interest added and minimum payments taken (owed '+s.debtTotal()+', cash '+s.cash()+')');
s.s.cash[me]=0;s.s.bank[me]=0;/* the loan went into the bank */const c0=s.credit();for(let i=0;i<3;i++){now+=DAY;s.tick();}
ok(s.credit()<c0,'missed payments lower the credit score ('+c0+' → '+s.credit()+')');
ok(s.s.log.some(l=>/Collections/.test(l.text)),'three missed = collections');
ok(!s.borrow('bank',1000).ok||s.credit()>=600,'a poor score gets turned down by the bank');
r=s.borrow('shark',500);ok(r.ok,'the street loan needs no credit check');
for(let i=0;i<3;i++){now+=DAY;s.s.cash[me]=0;s.s.bank[me]=0;s.tick();}ok(s.s.log.some(l=>/Kobe's crew came by/.test(l.text)),'missed street-loan payments bring Kobe\'s crew');
s.s.cash[me]=999999;for(const l of [...s.debtState().loans])s.repay(l.id,'all');ok(s.debtTotal()===0&&s.s.log.some(l=>/Debt free/.test(l.text)),'paying it all off: debt free');
// a bill with no cash goes on the card
const s2=mk();s2.s.cash[s2.me]=0;ok(s2.charge(s2.me,250,'the hospital bill')==='card'&&s2.debtTotal()===250,'a bill he can\'t cover goes on the card');
// trimesters
const s3=mk();now=Date.UTC(2026,11,20,12);s3.s.pregnancies.push({mother:'dina',father:'dion',start:now,due:now+3*DAY,ready:false,tri:1});
ok(s3.trimester('dina')===1,'first trimester at the start');now+=DAY*1.1;s3.tick();ok(s3.trimester('dina')===2&&s3.s.log.some(l=>/second trimester/.test(l.text)),'day two: second trimester, showing');
now+=DAY;s3.tick();ok(s3.trimester('dina')===3&&s3.s.log.some(l=>/third trimester/.test(l.text)),'day three: third trimester');
now+=DAY;s3.tick();ok(s3.s.pregnancies[0].ready,'then ready to have the baby');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
