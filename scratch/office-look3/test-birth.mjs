// node test-birth.mjs : a birth at the hospital or at home (owner 2026-12-17: "you should go to the hospital to give birth or do
// a home birth"). Pure logic, no browser.
import {Sim} from './src/sim.js';import {Life} from './src/life.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const mk=()=>{const life=new Life({get:async()=>null,put:async()=>({})},()=>{});life.save=()=>{};life.touch=()=>{};const s=new Sim(life,{rand:()=>.5});return s;};
for(const where of ['hospital','home']){const s=mk();s.s.pregnancies.push({mother:'dina',father:'dion',start:0,due:0,ready:true});
  const cash0=JSON.stringify(s.s.people[s.me]?.cash??null);
  const r=s.haveBaby('dina','Test'+where,'f',where);ok(r.ok&&r.where===where,`${where}: the baby is born (${r.text})`);
  ok(s.s.people[r.id]&&s.s.people[r.id].born===where,`${where}: recorded as born ${where}`);
  ok(where==='home'?/home birth/.test(r.text):/Empire General/.test(r.text),`${where}: the message says where`);
  ok(!s.s.pregnancies.some(q=>q.mother==='dina'),`${where}: the pregnancy is over`);}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
