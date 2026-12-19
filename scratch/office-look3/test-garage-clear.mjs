// node test-garage-clear.mjs : nobody parks across his garage door and a queue leaves the gap open (traffic.js keepClear), no browser.
// The same streets with the rule off are run too, so a pass means the rule did it.
import fs from 'fs';import {buildNet} from './src/roads.js';import {Traffic} from './src/traffic.js';
const [A,Z]=(process.env.PART||'0/1').split('/').map(Number);   // PART=0/4 … 3/4: run the parts side by side
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const src=fs.readdirSync('src').filter(f=>f.endsWith('.js')).map(f=>fs.readFileSync('src/'+f,'utf8')).join('\n');
const m=/GARAGE\s*=\s*\{[^}]*?door:\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]/.exec(src);if(!m){console.log('FAIL garage door position not found');process.exit(1);}
const K={x:+m[1],z:+m[2],r:3.2,reach:16},net=buildNet();
const types=[['sedan',4.8,30],['suv',4.85,24],['taxi',4.8,9],['boxtruck',7.4,5,'delivery'],['bus',12,3,'bus']].map(([id,len,weight,kind='car'])=>({id,len,weight,kind}));
function run(on){let parked=0,still=0,samples=0,through=0;
  for(let n=A;n<8;n+=Z){let a=n*7919+7;const rnd=()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
    const T=new Traffic(net,{rng:rnd,types,max:320,radius:170});if(on)T.keepClear=[K];T.hour=17;T.setFocus(K.x,K.z);
    // the driveway strip on each lane beside the door, measured along the road
    const probe=new Traffic(net,{types});probe.keepClear=[K];const strips=T.edges.map(e=>[e,probe.clearOn(e)]).filter(q=>q[1]);if(!strips.length)return null;
    parked+=T.parked.filter(c=>Math.hypot(c.x-K.x,c.z-K.z)<K.r+c_len(c)/2).length;const in0=new Set();
    for(let i=0;i<2400;i++){T.step(.05);for(const c of T.cars){if(c.path)continue;const q=strips.find(s=>s[0]===c.e);if(!q)continue;
        const inn=q[1].some(([a,b])=>c.s+c.len/2>a+.6&&c.s-c.len/2<b-.6);if(!inn){in0.delete(c.id);continue;}if(!in0.has(c.id)){in0.add(c.id);through++;}samples++;if(c.v<.2&&c.kind!=='delivery')still++;}}}
  return {parked,still,samples,through,seconds:+(still*.05).toFixed(0)};}
const c_len=c=>(types.find(t=>t.id===c.type)||{len:4.8}).len;
const off=run(false),on=run(true);console.log('  rule off',JSON.stringify(off),' rule on',JSON.stringify(on));
ok(on&&off,'his garage door is on a street with traffic');
if(on){ok(on.parked===0,`nobody parked across the door (${on.parked}; without the rule ${off.parked})`);
  ok(on.through>20/Z,`traffic still flows past it (${on.through} cars)`);
  ok(off.still===0?on.still===0:on.still<=off.still*.25,`cars standing in the gap: ${on.seconds} car-seconds in ${16/Z} minutes (without the rule ${off.seconds})`);}
console.log(fails?fails+' FAILED':'ALL PASS');process.exit(fails?1:0);
