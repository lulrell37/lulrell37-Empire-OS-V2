// node test-car-repair.mjs : a repaired car is whole at once, parked or driven (owner, 2026-12-27: "you repair car and it's still smoking and damaged")
import {Drive} from './src/drive.js';import {hurtCar,Crash} from './src/crashCore.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const saved={me:{model:'h_x',parked:{x:0,z:0,yaw:0}}},D=Object.create(Drive.prototype,{who:{value:'me'}});
Object.assign(D,{h:{P:{x:3,z:0,mode:'city'},life:{s:{}}},sim:()=>({car:w=>saved[w]}),parked:()=>saved.me.parked,box:()=>({hl:2.2,hw:.95}),free:()=>()=>true});
const b=D.body();b.o.dmg=hurtCar(null,0,80);D.setDamage(b.o.dmg);ok(D.body().o.dmg.hp===20&&saved.me.dmg.hp===20,'a crash is on the car and in the save');
D.setDamage(null);ok(!D.body().o.dmg&&!saved.me.dmg&&!D.damage(),'repaired: no damage on the parked car, so no smoke and no dents');
const n=D.body();n.o.dmg=hurtCar(n.o.dmg,0,5);D.setDamage(n.o.dmg);ok(saved.me.dmg.hp===95,'the next bump starts from a whole car, not the old wreck: '+saved.me.dmg.hp);
D.setDamage(hurtCar(null,1,70));delete saved.me.dmg;ok(!D.body().o.dmg,'a repair made anywhere else (a shop, another device) shows at once too');
D.driving=true;D.car={x:0,z:0,yaw:0,dmg:hurtCar(null,0,60)};D.owner='me';saved.me.dmg=D.car.dmg;D.setDamage(null);ok(!D.body().o.dmg,'repaired while he sits in it: whole');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
