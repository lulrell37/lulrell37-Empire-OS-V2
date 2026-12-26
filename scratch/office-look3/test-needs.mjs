// node test-needs.mjs : ignored needs have consequences, Sims style (owner 2026-12-17: "if you ignore your needs things
// happen, just like sims"). Pure logic, no browser.
import {Life} from './src/life.js';import {chanceOf} from './src/social.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const mk=()=>{const toasts=[],ev=[];const l=new Life({get:async()=>null,put:async()=>({})},m=>toasts.push(m));l.save=()=>{};l.touch=()=>{};l.onNeed=(k,id)=>ev.push([k,id]);return {l,toasts,ev};};
{const {l,ev,toasts}=mk();const n=l.me.needs;n.bladder=0;n.hygiene=80;l.consequences(l.s.player,.1);
  ok(ev.some(e=>e[0]==='accident'),'bladder at empty: an accident');ok(n.bladder===100&&n.hygiene===20,`bladder refilled, hygiene dropped (${n.bladder}, ${n.hygiene})`);
  ok(l.me.moodlets.some(m=>m.k==='peed'),'embarrassed moodlet');ok(toasts.length===1,'he is told');}
{const {l,ev}=mk();const n=l.me.needs;n.energy=0;l.consequences(l.s.player,.1);ok(ev.some(e=>e[0]==='passout')&&n.energy===30,'energy at empty: passes out, wakes with 30');}
{const {l,ev}=mk();const n=l.me.needs;n.hunger=0;l.consequences(l.s.player,2);ok(!ev.length,'hungry for 2 h at empty: nothing yet');
  l.consequences(l.s.player,2.1);ok(ev.some(e=>e[0]==='faint')&&n.hunger===20,'4 h at empty: faints, a little hunger back');
  n.hunger=0;l.consequences(l.s.player,4.1);n.hunger=0;let billed=0;l.bill=(id,n)=>billed+=n;l.consequences(l.s.player,4.1);
  ok(ev.filter(e=>e[0]==='faint').length===2&&ev.some(e=>e[0]==='hospital'),'third faint in a day: the hospital');
  ok(billed===400,'hospital bill charged');}
{const {l,ev}=mk();const n=l.me.needs;n.hunger=0;l.consequences(l.s.player,3);n.hunger=50;l.consequences(l.s.player,.1);n.hunger=0;l.consequences(l.s.player,3);
  ok(!ev.length,'eating in between resets the clock');}
{const {l,ev}=mk();const n=l.me.needs;n.hygiene=0;l.consequences(l.s.player,.1);l.consequences(l.s.player,.1);
  ok(ev.filter(e=>e[0]==='reeking').length===1,'reeking once, not every tick');ok(l.socialPenalty()===.5,'reeking halves the social odds');
  const r={friend:20,romance:0,recent:[]};const smelly=chanceOf('compliment',r,l);n.hygiene=90;const clean=chanceOf('compliment',r,l);
  ok(smelly<clean,`a compliment lands less often when he reeks (${smelly.toFixed(2)} < ${clean.toFixed(2)})`);}
{const {l,ev}=mk();const n=l.me.needs;n.fun=0;l.consequences(l.s.player,4.1);ok(ev.some(e=>e[0]==='meltdown')&&l.refusesWork(),'bored 4 h: meltdown, refuses work');
  n.fun=50;l.consequences(l.s.player,.1);ok(!l.refusesWork(),'some fun and he works again');}
{const {l,ev}=mk();const n=l.me.needs;n.social=0;l.consequences(l.s.player,12.1);ok(ev.some(e=>e[0]==='isolated'),'alone 12 h: so alone');}
{const {l,ev}=mk();l.lastHour=10;for(const k of Object.keys(l.me.needs))l.me.needs[k]=100;l.me.needs.bladder=.5;l.tick(11,1);ok(ev.some(e=>e[0]==='accident'),'the hourly tick runs them');}
{const {l}=mk();const n=l.me.needs;n.hygiene=0;n.fun=0;l.consequences(l.s.player,4.1);l.top('hygiene');l.top('fun');ok(n.hygiene===100&&n.fun===100&&!l.refusesWork()&&!l.socialPenalty()&&!l.me.moodlets.some(m=>m.k==='reeking'||m.k==='meltdown'),'a tapped need is full, and what being empty did is gone');ok(!l.top('nope'),'only real needs');}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
