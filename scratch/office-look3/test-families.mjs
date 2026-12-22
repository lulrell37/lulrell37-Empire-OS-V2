// node test-families.mjs: the families on the tree, how they feel about each other, and an old save brought up to date (pure code)
import assert from 'assert';import {Sim,blankSim,ensureSim} from './src/sim.js';import * as F from './src/families.js';import * as L from './src/life.js';
const mk=(player='tarell',s={})=>{const life={s:{player,...s},touch(){},save(){},fill(){},mood:()=>({score:0})};return new Sim(life);};const s=mk();
for(const [a,b,f] of F.TIES){assert.ok(s.person(a)&&s.person(b),a+' '+b);assert.ok(f>=-100&&f<=100&&a!==b);}assert.equal(new Set(F.TIES.map(([a,b])=>[a,b].sort().join('|'))).size,F.TIES.length,'no pair twice');
const R=(a,b,w)=>assert.equal(s.relation(a,b),w,`${a} is ${b}'s ${w}, got "${s.relation(a,b)}"`);
R('koby','stephanie','uncle');R('stephanie','koby','niece');R('koby','dion','brother');R('koby','dino','uncle');R('dino','koby','nephew');R('isaiah','dino','cousin');R('dino','isaiah','cousin');R('dion','isaiah','uncle');
R('mook','stephanie','father');R('dion','stephanie','stepdad');R('dino','stephanie','stepbrother');R('kiana','kiara','sister');R('kiana','amara','aunt');R('denise','amara','grandmother');R('dion','amara','grandfather');R('koby','dina','brother-in-law');R('elisa','dion','wife');R('india','koby','partner');R('mook','dion','');R('imani','india','sister');R('imani','isaiah','aunt');assert.equal(s.years('imani'),18);
assert.ok(F.tie('stephanie','koby').friend>=90&&F.tie('koby','stephanie').friend>=90,'Stephanie and Koby are close');assert.equal(s.ties('stephanie').filter(t=>t.id==='koby')[0].rel,'uncle');assert.ok(F.tie('stephanie','mook').friend<-60&&F.tie('elisa','mook').friend<-60);
assert.ok(s.related('koby','stephanie')&&s.related('koby','dino')&&s.related('isaiah','amara')===s.related('amara','isaiah')&&!s.related('koby','india')&&!s.related('deandre','kiara'));
const fam=s.familyOf('dion');for(const id of ['koby','india','isaiah','stephanie','amara'])assert.ok(fam.has(id),id);assert.deepEqual([...s.familyOf('tarell')],['tarell']);
for(const id of ['koby','india','imani','isaiah','mook','denise','kiana']){assert.ok(!s.canPlay(id));assert.ok(!s.households().some(h=>h.members.includes(id)),id+' waits for the people stage');}
// an older save keeps what happened and gains the rest
const old=blankSim();old.canonV=4;for(const id of ['koby','india','imani','isaiah','mook','denise','kiana'])delete old.people[id];delete old.study;old.people.kiara.parents=[];old.people.stephanie.parents=['elisa'];old.people.dion.name='Dion';delete old.people.dion.last;old.people.kid_a={...old.people.dino,id:'kid_a',parents:['dion','dina']};
const up=ensureSim(old);assert.deepEqual(up.people.stephanie.parents,['elisa','mook']);assert.deepEqual(up.people.kiara.parents,['denise']);assert.equal(up.people.dion.last,'Lyman');assert.ok(up.people.koby&&up.people.kid_a&&up.study.stephanie.degrees[0].level==='Doctorate');assert.deepEqual(ensureSim(up).people.stephanie.parents,['elisa','mook']);
// playing as Dion he starts from what they have, once, on top of what was there
const Life=Object.values(L).find(v=>typeof v==='function'&&v.prototype&&v.prototype.peekRel);const o=Object.create(Life.prototype);o.s={player:'dion',rel:{'dion:koby':{friend:5,romance:0,count:2,notes:[]}},sim:s.s};o.touch=()=>{};o.save=()=>{};
assert.equal(o.peekRel('koby').friend,93);assert.equal(o.s.rel['dion:koby'].friend,5,'looking changes nothing');assert.equal(o.rel('koby').friend,93);assert.equal(o.rel('koby').friend,93);const e=o.rel('elisa');assert.ok(e.friend===92&&e.romance===90);assert.equal(o.rel('stephanie_home'),o.rel('stephanie'));assert.equal(o.rel('stephanie').romance,0);assert.equal(o.rel('npc:1').friend,0);
o.s.player='tarell';assert.ok(o.rel('stephanie').crew&&o.rel('koby').friend===0);
console.log('families: ALL PASS');
