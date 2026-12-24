// node test-wayne-plan.mjs : Wayne Manor's grounds on the walking map, no browser: the front, the drive to the gates, round the fountain, round the house to the
// terrace, its steps, the garden and the graves; nothing walkable inside the house; every model placed is baked.
import {Nav} from './src/util.js';import {WM,WAYNE_DOOR,GRAVES,WAYNE_ITEMS,wayneItems,layWayne,wayneY} from './src/wayneLot.js';import {FRONTS_GLB} from './src/frontsCatalog.js';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const nav=new Nav(-1180,-2760,1770,2280,2);nav.block(-1180,-2760,2360,1800);nav.block(2184,-256,2336,-64,1);const lots=layWayne(nav),E=[2260,-148];
const go=(n,a,b)=>{const p=nav.path(...a,...b),e=p&&p.at(-1);ok(p&&Math.hypot(e[0]-b[0],e[1]-b[1])<2.6,'walk: '+n);return p||[];};
go('the entrance to the front door',E,WAYNE_DOOR.go);go('round the fountain to the gates',E,[2260,-122]);go('out through the gates',[2260,-122],[2260,-108]);go('round the house to the garden',E,[2260,-196]);
const t=go('up the steps to the garden door',[2260,-196],WAYNE_DOOR.backGo);ok(t.every(([x,z])=>z<-191.5||z>-189.4||Math.abs(x-2260)<3.4),'onto the terrace only by its steps');
go('to the graves',[2260,-196],GRAVES.go);go('down the middle of the garden',[2260,-196],[2260,-220]);
let in_=0;for(let x=-22;x<=22;x+=2)for(let z=-13;z<=13;z+=2)if(nav.at(WM.x+x,WM.z+z))in_++;ok(!in_,'nobody walks through the house ('+in_+')');
const I=wayneItems();ok(I.every(i=>i.x>2184&&i.x<2336&&i.z>-256&&i.z<-64),'all '+I.length+' pieces are on the lot');
const miss=[...new Set(WAYNE_ITEMS.map(i=>i[0]).filter(k=>!FRONTS_GLB[k]))];ok(!miss.length,'every model is baked'+(miss.length?': missing '+miss.join(' '):''));
ok(wayneY(...WAYNE_DOOR.backGo)===.8&&wayneY(2260,-191.8)<.01+.8&&wayneY(2260,-196)==null,'the terrace is .8 up, the steps go down to the garden');
ok(lots[0].x1-lots[0].x0>48,'the camera keeps clear of the house');
const cr=(id,r)=>I.filter(i=>i.id===id).every(i=>Math.abs(i.x-2260)>r||i.z>-116||i.id==='wy_fountain');ok(cr('wy_hedge',4)&&cr('wy_cone',4)&&cr('wy_stag',4),'nothing planted in the drive');
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
