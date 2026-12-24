// node heap.mjs : what the game keeps in memory standing downtown (?q=low draws small, the world is the same), by kind: mesh data by group, walking maps, everything typed. ~50 s
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:320,h:180,port:9478});
if(!await b.open(pageUrl()+'?q=low&t=11'+(process.env.Q||'')))throw new Error(b.errors.join('|'));
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;${js}})().then(x=>JSON.stringify(x??null))`));
await J(`for(let i=0;i<60;i++){g.step(.1);if(i%6===0)g.render(.1,true);await new Promise(r=>setTimeout(r,40));}g.pause(true)`);
const m=async()=>(await b.send('HeapProfiler.collectGarbage'),await b.send('Runtime.getHeapUsage')).result;const u=await m();
console.log('js objects',u.usedSize/1e6|0,'MB, typed arrays',(u.backingStorageSize||0)/1e6|0,'MB, embedder',(u.embedderHeapUsedSize||0)/1e6|0);
console.log(JSON.stringify(await J(`const seen=new Set(),by={},add=(k,a)=>{if(!a||!a.buffer||seen.has(a.buffer))return;seen.add(a.buffer);const r=by[k]=by[k]||[0,0];r[0]+=a.buffer.byteLength;r[1]++;};
 g.scene.traverse(o=>{let p=o,area='shared',top='';while(p.parent&&p.parent!==g.scene){if(p.userData.area)area=p.userData.area;p=p.parent;}if(p.userData.area)area=p.userData.area;top=(p.name||p.type).slice(0,18);const G=o.geometry;if(G){for(const a of [...Object.values(G.attributes),G.index].filter(Boolean))add(area+' | '+top+(o.visible?'':' hid'),a.array||(a.data&&a.data.array));for(const L of Object.values(G.morphAttributes||{}))for(const a of L)add('morph | '+top,a.array);}if(o.instanceMatrix)add(area+' | inst '+top,o.instanceMatrix.array);});
 return Object.entries(by).sort((a,b)=>b[1][0]-a[1][0]).slice(0,45).map(([k,v])=>k+' '+(v[0]/1e6).toFixed(1)+'MB x'+v[1])`),null,1));
await b.send('HeapProfiler.enable');
// biggest things by constructor
const q=async(expr)=>{const p=(await b.send('Runtime.evaluate',{expression:expr})).result.result.objectId,o=(await b.send('Runtime.queryObjects',{prototypeObjectId:p})).result.objects.objectId;return (await b.send('Runtime.callFunctionOn',{objectId:o,returnByValue:true,functionDeclaration:'function(){const s=new Set();let t=0;const L=[];for(const a of this){if(a.buffer){if(s.has(a.buffer))continue;s.add(a.buffer);t+=a.buffer.byteLength;L.push(a.buffer.byteLength);}}L.sort((x,y)=>y-x);return [this.length,Math.round(t/1e6)+" MB",L.slice(0,12).map(x=>+(x/1e6).toFixed(1))];}'})).result.result.value;};
for(const t of ['Float32Array','Float64Array','Uint8Array','Int8Array','Int16Array','Uint16Array','Uint32Array','Int32Array','Uint8ClampedArray'])console.log(t,JSON.stringify(await q(t+'.prototype')));
for(const t of ['Map','Set','Array','Object'])console.log(t,JSON.stringify((await q(t+'.prototype'))[0]));
b.close();process.exit(0);
