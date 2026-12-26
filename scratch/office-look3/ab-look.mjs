// node ab-look.mjs [n] : every block of numbers the page holds (ArrayBuffer), by size, and what is holding the big ones: the page's own memory beyond its objects
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:640,h:360,port:9594});try{
await b.send('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{const L=window.__AB=[];const O=ArrayBuffer;const note=(x,n)=>{if(n>200000){L.push([new WeakRef(x),n,(new Error().stack||'').split('\\n').slice(3,8).map(s=>s.trim().replace(/https?:\\/\\/[^ )]*\\//,'')).join(' < ')]);}return x;};
for(const T of ['Float32Array','Uint32Array','Uint16Array','Uint8Array','Int16Array','Int8Array','Uint8ClampedArray','Float64Array','Int32Array']){const C=window[T];window[T]=new Proxy(C,{construct(t,a,nt){const x=Reflect.construct(t,a,nt===window[T]?t:nt);if(!(a[0] instanceof O))note(x.buffer,x.byteLength);return x;}});}
const f=Response.prototype.arrayBuffer;Response.prototype.arrayBuffer=async function(){const x=await f.call(this);return note(x,x.byteLength);};})();`});
console.log(await b.open(pageUrl()+'?q=low&capture=1&stream=1'));await new Promise(r=>setTimeout(r,8000));await b.send('HeapProfiler.collectGarbage');
const r=JSON.parse(await b.ev(`JSON.stringify((()=>{const M=new Map();let t=0;for(const [w,n,s] of window.__AB){if(!w.deref())continue;t+=n;const q=M.get(s)||[0,0];q[0]+=n;q[1]++;M.set(s,q);}return {t,js:performance.memory.usedJSHeapSize,L:[...M].sort((a,b)=>b[1][0]-a[1][0]).slice(0,45)};})())`));
console.log('blocks held',r.t/1e6|0,'MB, page',r.js/1e6|0);for(const [s,[n,c]] of r.L)console.log((n/1e6).toFixed(1),c,s.slice(0,240));
}catch(e){console.log('ERR',String(e).slice(0,400));}finally{b.close();}
