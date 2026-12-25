// node test-bag.mjs : what he carries and each car's trunk (src/bag.js)
import assert from 'node:assert';import {Bag,ITEMS,AMMO,roomOf,atTrunk,trunkSpot,nameOf} from './src/bag.js';import {CARS} from './src/sim.js';
let n=0;const ok=(c,m)=>{assert(c,m);n++;};const s={},B=new Bag(s),me='tarell';
for(const id of ['g_ranger','g_porter','g_vesper','g_stagg','m_bat'])ok(B.give(me,{id,clip:5}).ok,id);
ok(!B.give(me,{id:'g_longview'}).ok,'a third long gun is refused');ok(!B.give(me,{id:'g_sheriff'}).ok,'a third handgun is refused');ok(!B.give(me,{id:'nothing'}).ok,'unknown');
B.draw(me,'l1');let v=B.shown(me);ok(v.hand.id==='g_ranger'&&v.back.length===1&&v.back[0].id==='g_porter','one in the hands, the other on the back');
ok(B.swap(me),'swaps');v=B.shown(me);ok(v.hand.id==='g_porter'&&v.back[0].id==='g_ranger','they change places');
B.draw(me,'h1');ok(B.shown(me).back.length===2&&B.swap(me)&&B.gun(me).id==='g_porter','both slung with a handgun out, and back to the last one');
B.holster(me);ok(!B.shown(me).hand&&!B.shown(me).open,'holstered: nobody sees a gun in his hands');ok(!B.draw(me,'zz'),'no such slot');
// rounds: never more than he has, a pump goes one at a time
ok(B.addAmmo(me,'rifle',1e6)===AMMO.rifle.max,'ammo stops at the most he can carry');B.draw(me,'l1');ok(B.reload(me)===25&&B.gun(me).clip===30&&B.ammo(me,'rifle')===AMMO.rifle.max-25,'reload fills the magazine');ok(B.reload(me)===0,'full already');
let shots=0;while(B.fire(me))shots++;ok(shots===30,'thirty shots, then it clicks');B.draw(me,'l2');B.addAmmo(me,'shell',2);ok(B.reload(me)===1&&B.reload(me)===1&&B.reload(me)===0,'shells one at a time, until there are none');
// the trunk
const car={model:'h_tempesta'},big={model:'h_homestead'},count=()=>['l1','l2','h1','h2','m'].filter(k=>B.of(me).on[k]).length;ok(Object.keys(CARS).every(k=>roomOf(k)>0),'every car has a trunk');
ok(B.putIn(me,car,'l1').ok&&B.gun(me,'l1')===null&&car.trunk[0].clip===0,'the rifle goes in with its magazine as it was');ok(B.putIn(me,car,'l2').ok&&!B.of(me).hand,'what he held is out of his hands');
ok(!B.putIn(me,car,'m').ok&&B.gun(me,'m'),'a supercar is full after two; the bat stays with him');const t=count();ok(B.putIn(me,big,'m').ok&&count()===t-1,'a pickup takes it');
ok(B.takeOut(me,car,1).ok&&B.gun(me,'l1').id==='g_porter','and out again');ok(car.trunk.length===1&&!big.trunk.some(e=>e.id==='g_ranger'),'each car keeps its own');
// loose things, bags, things from the shops
ok(B.give(me,{id:'a_med',n:3}).ok&&!B.give(me,{id:'a_med',n:3}).ok,'four kits at most');ok(B.give(me,{name:'Leather jacket',size:2}).ok,'a jacket from the mall');ok(!B.give(me,{name:'Television',size:9}).ok,'pockets are full');
ok(B.give(me,{id:'b_duffel'}).ok&&B.give(me,{name:'Television',size:9}).ok,'a duffel makes room');const di=B.of(me).items.findIndex(e=>e.id==='b_duffel');ok(!B.putIn(me,big,di).ok,'the bag can not come off while it is needed');
const mi=B.of(me).items.findIndex(e=>e.id==='a_med');ok(B.putIn(me,big,mi,2).ok&&B.of(me).items[mi].n===1&&big.trunk.find(e=>e.id==='a_med').n===2,'two of three');
const sum=id=>[...B.of(me).items,...big.trunk].filter(e=>e.id===id).reduce((a,e)=>a+(e.n||1),0);for(let i=0;i<300;i++){const b=B.of(me),L=big.trunk;if(Math.random()<.5&&b.items.length)B.putIn(me,big,Math.floor(Math.random()*b.items.length),1+Math.floor(Math.random()*3));else if(L.length)B.takeOut(me,big,Math.floor(Math.random()*L.length),1+Math.floor(Math.random()*3));}
ok(sum('a_med')===3&&sum('b_duffel')===1,'nothing is ever lost or doubled, however it is moved');ok(B.trunkRoom(big).used<=B.trunkRoom(big).max,'never over full');
// the save: comes back the same, and rubbish does no harm
const back=new Bag(JSON.parse(JSON.stringify(s)));ok(JSON.stringify(back.of(me))===JSON.stringify(B.of(me)),'saved and loaded the same');const bad=new Bag({bags:{x:{items:[null,{id:'zz'},{id:'a_med',n:-4},5]},y:'no'}});ok(bad.of('x').items.length===0&&bad.of('y').hand===null,'a broken save');
// standing at the back of it
for(const yaw of [0,1.1,Math.PI,-2]){const c={x:10,z:-4,yaw},q=trunkSpot(c,4.6);ok(atTrunk(c,4.6,q.x,q.z),'at the back');ok(!atTrunk(c,4.6,c.x+Math.sin(yaw)*3,c.z+Math.cos(yaw)*3)&&!atTrunk(c,4.6,c.x+Math.cos(yaw)*1.4,c.z-Math.sin(yaw)*1.4),'not the front or the side');}
ok(nameOf({id:'a_med',n:2})==='First aid kit ×2','names');console.log('ALL PASS',n);
