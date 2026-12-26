// how long building a person holds the game still: A.R.A. near and far, first time and again, and the longest single hold
process.env.TEXMAX='128';const {launch,pageUrl}=await import('./lib.mjs');const b=await launch({w:320,h:200,port:9597});
try{console.log(await b.open(pageUrl()+'?q=low&t=14&capture=1&stream=1&people=0'+(process.env.Q||'')));
console.log(await b.ev(`(async()=>{const g=window.__game;g.pause(true);const L=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>L.push(e.duration|0))).observe({entryTypes:['longtask']});const out={},wait=ms=>new Promise(r=>setTimeout(r,ms));await wait(500);
for(const id of ['ara','deandre'].slice(0,1)){const B=g.office.figs[id].userData.rigged;for(const [n,lod] of [['far',true],['near',false],['near again',false],['far again',true]]){L.length=0;const t=performance.now();const m=await B._load(lod);const ms=performance.now()-t|0;await wait(400);out[id+' '+n]={ms,holds:L.slice().sort((a,b)=>b-a).slice(0,5)};B._free&&B._free(m);}}
return JSON.stringify({out,mem:performance.memory&&performance.memory.usedJSHeapSize/1e6|0,ktx:window.__ktx},null,1)})()`));
}catch(e){console.log('ERR',e.message.slice(0,500));}finally{b.close();}process.exit(0);
