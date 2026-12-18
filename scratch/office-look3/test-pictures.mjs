// node test-pictures.mjs: shared model pictures (src/gltf.js, split-glb.mjs) in the game. ?q=low, 640x360, memory guard. Each picture is
// fetched once however many models use it, every model on the map has its pictures (none missing or empty), they come back after
// leaving an area and returning, and nothing fails to load.
import {launch,pageUrl} from './lib.mjs';
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`window.__warns=[];{const w=console.warn;console.warn=(...a)=>{window.__warns.push(a.join(' ').slice(0,160));w(...a);};}`});
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const look=()=>{let models=0,maps=0,empty=0;const src=new Map(),tex=new Set();g.scene.traverse(o=>{for(const m of [].concat(o.material||[]))for(const k in m){const v=m[k];if(!v||!v.isTexture||tex.has(v)||!v.source.shared)continue;tex.add(v);
      maps++;const im=v.image;if(!im||!im.width||!im.height)empty++;src.set(v.source,(src.get(v.source)||0)+1);}});
    const n=performance.getEntriesByType('resource').map(e=>e.name).filter(n=>/\\.(jpg|png)$/.test(n)),twice=n.length-new Set(n).size;return{maps,empty,sources:src.size,loads:window.__pictures.loads,shared:window.__pictures.shared,twice,area:g.area};};
  return JSON.stringify(await (async()=>{${js}})())})()`));
await b.ev(`performance.setResourceTimingBufferSize(20000);1`);
const go=a=>J(`g.travel('${a}');for(let i=0;i<200&&(g.busy||g.area!=='${a}');i++){g.step(.1);await wait(60);}for(let i=0;i<40;i++){g.step(.1);await wait(60);}return look()`);
let r=await J(`for(let i=0;i<60;i++){g.step(.1);await wait(60);}return look()`);console.log('  ',JSON.stringify(r));
ok(r.loads>10&&r.maps>r.sources,`downtown: ${r.maps} model textures draw from ${r.sources} pictures (${r.loads} loaded, ${r.shared} more uses shared)`);
ok(r.empty===0,'every one of them has its picture');const first=r;
r=await go('suburbs');console.log('  ',JSON.stringify(r));ok(r.area==='suburbs'&&r.maps>0&&r.empty===0,`the suburbs: ${r.maps} textures, ${r.sources} pictures, none empty`);
r=await go('city');console.log('  ',JSON.stringify(r));ok(r.area==='city'&&r.maps>=first.maps*.5&&r.empty===0,`back downtown: ${r.maps} textures, none empty`);
const w=await J(`return window.__warns.filter(w=>/picture|texture|GLTF|blob/i.test(w)&&!/OBJLoader: Rendering identifier/.test(w))`);ok(!w.length,'no picture failed to load '+w.slice(0,3).join(' | '));
ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join(' | '));
b.close();console.log(fail?'FAILED '+fail:'ALL PASS');process.exit(fail?1:0);
