// node test-degrees.mjs: enrolling, classes, the final, the diploma and what it is worth in a job (pure code, no browser)
import assert from 'assert';import {Sim,CAREERS} from './src/sim.js';import * as D from './src/degrees.js';
let t=Date.UTC(2026,11,22,15);const life={s:{player:'tarell'},touch(){},save(){},fill(){},mood:()=>({score:0})};const sim=new Sim(life,{now:()=>t,rand:Math.random});const me=sim.me;sim.name(me);sim.person(me)||(sim.s.people[me]={});sim.s.cash[me]=5000;
for(const [k,M] of Object.entries(D.MAJORS)){assert.equal(M.q.length,16,k);for(const q of M.q){assert.equal(q.length,4,q[0]);assert.equal(new Set(q).size,4,q[0]);}for(const j of M.jobs)assert.ok(CAREERS[j]);}
assert.deepEqual(new Set(Object.values(D.MAJORS).flatMap(m=>m.jobs)),new Set(Object.keys(CAREERS).filter(k=>k!=='army')),'every job but the army (you enlist) has a degree behind it');
assert.match(new D.Class(sim,'unbiz').text,/for students/);assert.ok(D.enrol(sim,'business').ok);assert.ok(!D.enrol(sim,'business').ok);
assert.match(D.canSit(sim,'unlaw').text,/This is Law/);const r=D.record(sim);assert.ok(r.hall&&r.room>=201&&r.room<=214);
const sit=(good=true)=>{const c=new D.Class(sim,'unbiz');assert.ok(c.ok,c.text);assert.equal(c.finish(),null,'no result before the last answer');for(;;){const q=c.ask();const a=c.qs[c.i].a;const o=good?a:q.opts.find(x=>x!==a);if(c.answer(o).over)break;}const cash=sim.cash(me),f=c.finish();assert.equal(c.finish(),null);return {c,f,paid:cash-sim.cash(me)};};
D.study(sim);const c0=new D.Class(sim,'unbiz');assert.equal(c0.ask().opts.length,2);assert.ok(c0.ask().opts.includes(c0.qs[0].a));
let x=sit(false);assert.equal(r.done,0);assert.equal(x.paid,D.TUITION);sit();sit();assert.equal(r.done,2);assert.match(D.canSit(sim,'unbiz').text,/three classes/);
for(let i=0;i<9&&r.done<D.CLASSES;i++){t+=D.DAY/2;if(D.canSit(sim,'unbiz').ok)sit();t+=D.DAY/2;}assert.equal(r.done,8);
t+=D.DAY;let f=sit(false);assert.ok(f.c.final&&!r.ready&&/need 6/.test(f.f.text));assert.equal(D.diploma(sim),null);sit();assert.ok(r.ready);const d=D.diploma(sim);assert.equal(d.M.name,'Business');assert.equal(D.diploma(sim),null);assert.ok(!D.enrol(sim,'business').ok);
assert.ok(D.hasDegreeFor(sim,'office')&&!D.hasDegreeFor(sim,'lab'));sim.apply('office');assert.equal(sim.job().level,1);const b=sim.cash(me);const w=sim.work(12);assert.ok(w.ok,w.text);assert.equal(sim.cash(me)-b,Math.round(160*1.2));
sim.apply('lab');assert.equal(sim.job().level,0);const s2=new Sim({...life,s:{player:'tarell',sim:JSON.parse(JSON.stringify(sim.s))}},{now:()=>t});assert.ok(D.hasDegreeFor(s2,'office',me),'kept in the save');
assert.ok(D.hasDegreeFor(sim,'lab','stephanie'),'Stephanie has her degree');
console.log('degrees: ALL PASS');
