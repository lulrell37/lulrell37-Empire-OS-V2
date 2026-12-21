// Cooking you can see (cooking.js, kitchen.js, kitchenScene.js): in his penthouse an empty fridge cooks nothing; groceries are
// delivered and he carries the bag to the fridge; he cooks for himself (food out of the fridge in his hands, chopped on the board,
// in the pan with steam, plated, eaten at the dining table); a meal for 4 goes on the counter as a family dish; he puts what's left
// in the fridge; leftovers; the dirty plate goes to the sink. ?q=low, small window, memory guard. SHOTS=dir saves pictures.
import {launch} from './lib.mjs';
const SH=process.env.SHOTS;let fails=0;const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m,x);if(!c)fails++;};
const b=await launch({w:700,h:420,port:9497}),E=b.ev,w=ms=>new Promise(r=>setTimeout(r,ms));
const run=async(s)=>{for(let i=0;i<s*4;i++){await E('for(let i=0;i<5;i++)__game.step(.05);1');await w(50);}};
const J=async s=>JSON.parse(await E(s));
const shot=async(name,look)=>{if(!SH)return;await E(`(()=>{const g=__game;${look||''};g.snapCam();g.placeCam(.1,true);g.render();g.render();return 1})()`);await w(250);await b.shot(SH+'/'+name+'.png');};
await b.open('http://folder/?t=12&q=low');await E('__game.pause(true);document.getElementById("help").style.display="none";localStorage.clear();1');
await E("__game.enterHome('tarell');1");await run(4);
await E("(()=>{const g=__game;g.life.s.kitchen={};return 1})()");
const F=await J("JSON.stringify(__game.interactables().filter(i=>i.k==='use'&&(i.use==='fridge'||i.use==='stove')).map(i=>({use:i.use,x:i.x,z:i.z})))");
ok(F.some(f=>f.use==='fridge')&&F.some(f=>f.use==='stove'),'his kitchen has a fridge and a stove',JSON.stringify(F));
const fr="__game.interactables().find(i=>i.k==='use'&&i.use==='fridge')",sv="__game.interactables().find(i=>i.k==='use'&&i.use==='stove')";
const menu=await J(`JSON.stringify(__game.cook.stoveItems(${sv}).map(i=>({k:i.key,n:(i.items||[]).map(x=>({k:x.key,dim:!!x.dim,h:x.hint}))})))`);
ok(menu[0].n.every(x=>x.dim),'an empty fridge: every recipe greyed with what it needs',JSON.stringify(menu[0].n[2]));
const PART=process.env.PART||'all';let shotSb=false;
if(PART!=='2'){
// groceries
await E(`(()=>{const f=${fr};__game.cook.pick(f,'g:'+JSON.stringify({tomato:6,onion:3,pepper:4,carrot:4,potato:6,beans:2,steak:4,chicken:2,eggs:1,pasta:2,rice:1}));return 1})()`);
let bag=null;for(let k=0;k<30;k++){await run(.5);const s=await J("JSON.stringify({h:!!__game.kscene.holding(__game.player||__game.me),q:__game.doer.list().map(j=>j.label),bag:[...__game.kscene.items].map(h=>h.key)})");if(s.h&&!bag){bag=s;}if(!s.q.length)break;}
ok(bag&&bag.bag.includes('kw_grocery_bag'),'the delivery bag is in his hands on the way to the fridge',JSON.stringify(bag));
const st=await J("JSON.stringify(__game.cook.kit().stock)");ok(st.eggs===12&&st.pasta===8&&st.tomato===6,'the groceries are in the fridge',JSON.stringify(st));
// cook for himself: steak
await E(`(()=>{__game.cook.pick(${sv},'cook:steak:1');return 1})()`);
const seen=new Set(),poses=new Set();let held=new Set(),steam=0,sat=false,ate=false;
for(let k=0;k<160;k++){await run(.5);const s=await J("JSON.stringify({items:[...__game.kscene.items].map(h=>h.key),h:(()=>{const x=__game.kscene.holding(__game.player);return x&&x.key})(),g:__game.P.gesture&&__game.P.gesture.kind,st:__game.kscene.steams.size,sit:!!(__game.P.act&&__game.P.act.sit),q:__game.doer.list().map(j=>j.label),hunger:__game.life.me.needs.hunger})");
  s.items.forEach(i=>seen.add(i));if(s.h)held.add(s.h);if(s.g)poses.add(s.g);if(s.st)steam=1;if(s.sit)sat=true;
  if(SH&&s.g==='chop'&&!seen.has('_shotchop')){seen.add('_shotchop');await shot('cook-chop',"g.cam.yaw=g.P.yaw+1.25;g.cam.dist=2.4;g.cam.pitch=.38");}
  if(SH&&s.st&&!seen.has('_shotpan')){seen.add('_shotpan');await shot('cook-stove',"g.cam.yaw=g.P.yaw+1.25;g.cam.dist=2.4;g.cam.pitch=.45");}
  if(SH&&s.sit&&!seen.has('_shoteat')){seen.add('_shoteat');await shot('cook-eat',"g.cam.yaw=g.P.yaw+1.1;g.cam.dist=2.8;g.cam.pitch=.4");}
  if(!s.q.length)break;}
ok(held.has('kw_steak_raw'),'he takes the steak out of the fridge in his hands',[...held].join(','));
ok(seen.has('kw_board')&&seen.has('kw_board_chopped')&&poses.has('chop'),'board out, he chops (the chopped veg appear)',[...poses].join(','));
ok(held.has('kw_knife')&&(held.has('kw_spatula')||held.has('kw_spoon')),'knife in hand for the prep, the spatula at the stove');
ok(seen.has('kw_skillet')&&seen.has('kw_pan_steak')&&steam,'the pan goes on the stove, the steak in it, steam rising');
ok(poses.has('stir')&&poses.has('plate'),'stirring, then plating',[...poses].join(','));
ok(seen.has('kw_plate_steak'),'a plate of steak, mash and beans');
ok(sat,'he sat at the dining table to eat');
const after=await J("JSON.stringify({stock:__game.cook.kit().stock,dirty:__game.cook.out.dirty.length,hunger:__game.life.me.needs.hunger})");
ok(after.stock.steak===3&&after.stock.potato===5,'the steak and potato came out of the fridge',JSON.stringify(after.stock));
ok(after.dirty===1,'the dirty plate is left on the table');
}else{await E(`(()=>{const g=__game;g.cook.kit().stock={tomato:6,onion:3,pepper:4,carrot:4,potato:6,beans:8,steak:4,chicken:4,eggs:12,pasta:8,rice:8};return 1})()`);}
if(PART!=='1'){
// a meal for 4: the family dish on the counter, he serves himself, then puts the rest away
await E("__game.life.me.needs.hunger=20;1");
await E(`(()=>{__game.cook.pick(${sv},'cook:pasta:4');return 1})()`);
let dish=null;for(let k=0;k<200;k++){await run(.5);const s=await J("JSON.stringify({d:__game.cook.out.dish&&{n:__game.cook.out.dish.servings,k:__game.cook.out.dish.h.key},q:__game.doer.list().length,it:[...__game.kscene.items].map(h=>h.key)})");
  if(s.d&&!dish){dish=s.d;if(SH)await shot('cook-dish',"g.cam.yaw=g.P.yaw+1.2;g.cam.dist=2.6;g.cam.pitch=.5");}if(!s.q)break;}
ok(dish&&dish.k==='kw_serving_pasta'&&dish.n===4,'4 servings of spaghetti in the baking dish on the counter',JSON.stringify(dish));
const left=await J("JSON.stringify(__game.cook.out.dish&&__game.cook.out.dish.servings)");ok(left===3,'he took a plate: 3 left',left);
await E("(()=>{const g=__game,d=g.interactables().find(i=>i.k==='dish');const m=g.cook.dishMenu(d);m.pick({key:'away'});return 1})()");
let box=false;for(let k=0;k<60;k++){await run(.5);const s=await J("JSON.stringify({h:(__game.kscene.holding(__game.player)||{}).key,q:__game.doer.list().length})");if(s.h==='kw_container_full'){box=true;if(SH&&!shotSb){shotSb=true;await shot('cook-leftovers',"g.cam.yaw=g.P.yaw+1.3;g.cam.dist=2.6;g.cam.pitch=.3");}}if(!s.q)break;}
ok(box,'he carries the leftovers in a container to the fridge');
const L=await J("JSON.stringify(__game.cook.kit().leftovers)");ok(L.length===1&&L[0].servings===3&&L[0].recipe==='pasta','3 servings of spaghetti are in the fridge',JSON.stringify(L));
const fm=await J(`JSON.stringify(__game.cook.fridgeItems(${fr}).map(i=>i.key))`);ok(fm.includes('left'),'the fridge menu offers the leftovers');
// clean up
const nd=await J("__game.cook.out.dirty.length");ok(nd>=1,'dirty plates to clear',nd);
await E("(()=>{__game.doer.push(__game.cook.cleanJob());return 1})()");
let washed=false;for(let k=0;k<80;k++){await run(.5);const s=await J("JSON.stringify({g:__game.P.gesture&&__game.P.gesture.kind,q:__game.doer.list().length})");if(s.g==='wash')washed=true;if(!s.q)break;}
ok(washed&&(await J("__game.cook.out.dirty.length"))===0,'he took the plates to the sink and washed them');
// cancelling a meal part way puts the food back
const s0=await J("JSON.stringify(__game.cook.kit().stock)");await E(`(()=>{__game.cook.pick(${sv},'cook:stirfry:2');return 1})()`);await run(10);
await E("__game.doer.cancel(__game.doer.cur&&__game.doer.cur.id);1");await run(2);
const s1=await J("JSON.stringify({s:__game.cook.kit().stock,n:__game.kscene.items.size,h:!!__game.kscene.holding(__game.player)})");
ok(JSON.stringify(s1.s)===JSON.stringify(s0)&&!s1.h,'stopped part way: the food goes back, nothing left in his hands',JSON.stringify(s1));
}
ok(!b.errors.length,'no errors',b.errors.slice(0,3).join(' / '));
await b.close();console.log(fails?'FAILED '+fails:'ALL PASS');process.exit(fails?1:0);
