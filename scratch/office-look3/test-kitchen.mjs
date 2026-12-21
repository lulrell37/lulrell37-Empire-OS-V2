// kitchen.js: what's in each fridge, what a recipe needs for 1-8 servings, only cooking what's there, leftovers spoiling.
import * as K from './src/kitchen.js';
let fails=0;const ok=(c,m,x='')=>{console.log((c?'PASS ':'FAIL ')+m,x);if(!c)fails++;};
const save={},k=K.kitchenOf(save,'tarell');
ok(K.stockLines(k).length===0&&!K.canCook(k,'pasta',1),'an empty fridge cooks nothing');
ok(/needs/.test(K.shortLine(k,'pasta',2)),'the menu says what is missing',K.shortLine(k,'pasta',2));
const added=K.putAway(k,{pasta:1,tomato:2,onion:1,eggs:1});
ok(added.eggs===12&&added.pasta===4&&K.have(k,'tomato')===2,'groceries go in the fridge as uses (a carton = 12 eggs, a box = 4 servings)',JSON.stringify(added));
ok(K.canCook(k,'pasta',4)&&!K.canCook(k,'pasta',8),'4 servings of spaghetti fit, 8 do not',K.shortLine(k,'pasta',8));
ok(K.maxServings(k,'pasta')===4,'most servings = 4');
const n=K.needFor('pasta',3);ok(n.tomato===2&&n.onion===1&&n.pasta===3,'fractions round up for the whole meal',JSON.stringify(n));
const used=K.takeFor(k,'pasta',4);ok(used&&K.have(k,'pasta')===0&&K.have(k,'tomato')===0,'cooking takes the food out',JSON.stringify(used));
ok(K.takeFor(k,'pasta',1)===false&&K.have(k,'eggs')===12,'not enough: nothing is taken');
ok(K.canCook(k,'eggs',1)&&K.takeFor(k,'eggs',1)&&K.have(k,'eggs')===10,'eggs for himself take 2');
const t0=Date.now();const l=K.addLeftover(k,'pasta',3,t0);
ok(K.freshLeftovers(k,t0+3600e3).length===1,'leftovers keep');ok(K.eatLeftover(k,l.id).servings===2,'a serving eaten');
ok(K.spoiledLeftovers(k,t0+49*3600e3).length===1&&K.freshLeftovers(k,t0+49*3600e3).length===0,'after two days they have gone off');
ok(K.binSpoiled(k,t0+49*3600e3)===1&&k.leftovers.length===0,'thrown out');
ok(K.cookMins('stirfry',8)>K.cookMins('stirfry',1)&&K.cookMins('stirfry',8)<K.cookMins('stirfry',1)*3,'bigger meals take longer, not 8x',K.cookMins('stirfry',1)+' / '+K.cookMins('stirfry',8));
ok(K.kitchenOf(save,'dion')!==k&&K.kitchenOf(save,'dion').stock.eggs==null,'each home has its own fridge');
for(const [id,R] of Object.entries(K.RECIPES)){for(const it of Object.keys(R.need))ok(!!K.ITEMS[it],`${id}: ${it} is something you can buy`);}
console.log(fails?'FAILED '+fails:'ALL PASS');process.exit(fails?1:0);
