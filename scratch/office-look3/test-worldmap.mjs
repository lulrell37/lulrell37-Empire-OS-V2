// The world map is the plan he approved (2026-12-22): a coming place says so, a built one takes him there, his arrow is where he is
// (on its new spot while he is in an area that has not moved yet). node test-worldmap.mjs  (q=low, 900x410, about 40 s)
import {launch,pageUrl} from './lib.mjs';
const b=await launch({w:900,h:410});const w=ms=>new Promise(r=>setTimeout(r,ms));let bad=0;const ok=(c,m)=>{console.log((c?'ok   ':'FAIL ')+m);if(!c)bad++;};
try{await b.open(pageUrl());for(let i=0;i<40&&await b.ev('!!(window.__game&&__game.busy)');i++)await w(500);await w(500);
 await b.ev(`document.getElementById('bPlaces').click()`);await w(500);
 const tap=n=>b.ev(`(()=>{const m=window.__worldMap;const h=m.hits.find(h=>h.p.name===${JSON.stringify(n)});if(!h)return 'nohit';m.tap(h.x,h.y);return 'tapped'})()`);
 ok(await tap('Empire General Hospital')==='tapped','hospital pin is on the map');
 const t=await b.ev(`document.querySelector('#wmap .wt').textContent+'|'+getComputedStyle(document.querySelector('#wmap .wt')).display`);
 ok(/coming soon/.test(t)&&/block/.test(t),'a coming place says so: '+t);
 ok(await b.ev(`getComputedStyle(document.getElementById('wmap')).display`)==='block','the map stays open for a coming place');
 ok(await tap('The park')==='tapped','park pin tapped');for(let i=0;i<30;i++){await w(500);if(!await b.ev('!!__game.busy'))break;}await w(500);
 const p=await b.ev(`JSON.stringify({x:__game.P.x|0,z:__game.P.z|0,open:getComputedStyle(document.getElementById('wmap')).display})`);
 const q=JSON.parse(p);ok(q.open==='none'&&Math.hypot(q.x+57,q.z-110)<15,'a built place takes him there: '+p);
 await b.ev(`document.getElementById('bPlaces').click()`);await w(400);
 const me=await b.ev(`(()=>{const m=window.__worldMap,h=m.here();return JSON.stringify(h&&{x:h.x|0,z:h.z|0})})()`);
 ok(me&&Math.hypot(JSON.parse(me).x+57,JSON.parse(me).z-110)<15,'his arrow is where he stands: '+me);
 await b.ev(`document.querySelector('#wmap [data-a=x]').click()`);await b.ev(`__game.travel('chapel')`);for(let i=0;i<30;i++){await w(500);if(await b.ev(`(__game.P.x|0)<-400`))break;}await w(800);
 const ch=await b.ev(`(()=>{const h=window.__worldMap.here();return JSON.stringify(h&&{x:h.x|0,z:h.z|0})})()`);
 {const c=JSON.parse(ch);ok(Math.hypot(c.x+560,c.z+449)<4,'at the chapel (really on its lot since 2026-12-22) his arrow is where he stands: '+ch);}
 ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2));
}finally{await b.close();}
console.log(bad?bad+' FAILED':'ALL PASS');
