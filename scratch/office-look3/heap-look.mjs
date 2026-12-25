// node heap-look.mjs : what fills the page's own memory, by the code that made it and still holds it (lag work, 2026-12-25)
import {launch,pageUrl} from './lib.mjs';import {readFileSync} from 'fs';
const b=await launch({w:640,h:360,port:9593});try{await b.send('HeapProfiler.enable');await b.send('HeapProfiler.startSampling',{samplingInterval:262144});
const ok=await b.open(pageUrl()+'?q=low&capture=1&stream=1');console.log('open',ok);await new Promise(r=>setTimeout(r,6000));await b.send('HeapProfiler.collectGarbage');
console.log('heap',await b.ev('JSON.stringify([performance.memory.usedJSHeapSize/1e6|0,performance.memory.totalJSHeapSize/1e6|0])'));
const r=(await b.send('HeapProfiler.getSamplingProfile')).result.profile,by=new Map(),inc=new Map();
const go=(n,stack)=>{const f=n.callFrame,k=(f.functionName||'(anon)')+' '+f.lineNumber+':'+f.columnNumber;by.set(k,(by.get(k)||0)+n.selfSize);let t=n.selfSize;const st=stack.has(k);if(!st)stack.add(k);for(const c of n.children)t+=go(c,stack);if(!st){stack.delete(k);inc.set(k,(inc.get(k)||0)+t);}return t;};
console.log('sampled MB',go(r.head,new Set())/1e6|0);const top=(m,n)=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>(v/1e6).toFixed(1)+'  '+k).join('\n');console.log('--- self\n'+top(by,35)+'\n--- with callees\n'+top(inc,45));
}finally{b.close();}
