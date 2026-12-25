// node heap-count.mjs : how many live objects of each kind the page holds after loading, and what they add up to
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:480,h:270,port:9611});
try{console.log(await b.open(pageUrl()+'?q=low&t=11&capture=1&stream=1&people=0'));await b.ev('window.__game.pause(true);1');await b.send('HeapProfiler.enable');await b.send('HeapProfiler.collectGarbage');
const of=async(expr,fn)=>{const p=(await b.send('Runtime.evaluate',{expression:expr})),id=(p.result.result||p.result).objectId;const q=await b.send('Runtime.queryObjects',{prototypeObjectId:id});const o=(q.result.objects||q.objects).objectId;const r=await b.send('Runtime.callFunctionOn',{objectId:o,functionDeclaration:fn,returnByValue:true});await b.send('Runtime.releaseObject',{objectId:o});const v=(r.result.result||r.result);return JSON.stringify(v.value);};
const T='window.__game.THREE';
const L=[['ArrayBuffer','ArrayBuffer.prototype','function(){let n=0,big=[];for(const a of this){n+=a.byteLength;if(a.byteLength>2e6)big.push(a.byteLength/1e6|0);}return {n:this.length,MB:n/1e6|0,big:big.sort((a,b)=>b-a).slice(0,40)};}'],
['Array','Array.prototype','function(){let n=0,num=0,big=[];for(const a of this){n+=a.length;if(a.length>20000){big.push([a.length,typeof a[0]+(a[0]&&a[0].constructor?":"+a[0].constructor.name:""),Object.keys(a[0]||{}).slice(0,6).join()]);}}big.sort((a,b)=>b[0]-a[0]);const s={};for(const a of this){const k=a.length<4?"<4":a.length<20?"<20":a.length<1000?"<1000":"big";s[k]=(s[k]||0)+1;}return {n:this.length,slots:n,s,big:big.slice(0,30)};}'],
['Map','Map.prototype','function(){let n=0,big=[];for(const a of this){n+=a.size;if(a.size>5000)big.push([a.size,String([...a.keys()][0]).slice(0,30)]);}return {n:this.length,entries:n,big:big.sort((a,b)=>b[0]-a[0]).slice(0,20)};}'],
['Set','Set.prototype','function(){let n=0;for(const a of this)n+=a.size;return {n:this.length,entries:n};}'],
['Function','Function.prototype','function(){return this.length}'],
['Object','Object.prototype','function(){const s={},k2={};for(const a of this){let k;try{k=a.constructor&&a.constructor!==Object?a.constructor.name:"{"+Object.keys(a).slice(0,5).join()+"}";}catch{k="?";}s[k]=(s[k]||0)+1;}return {n:this.length,top:Object.entries(s).sort((a,b)=>b[1]-a[1]).slice(0,45)};}']];
for(const [n,e,f] of L){try{console.log(n,await of(e,f));}catch(x){console.log(n,'failed',String(x).slice(0,200));}}
console.log(JSON.stringify(await b.ev('JSON.stringify({heap:performance.memory.usedJSHeapSize/1e6|0,code:document.documentElement.outerHTML.length})')));
}catch(e){console.log('FAIL',String(e).slice(0,300));}finally{b.close();}process.exit(0);
