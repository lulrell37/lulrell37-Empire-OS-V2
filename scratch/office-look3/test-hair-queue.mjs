// a slider pulled fast: only the one growing and the newest are grown, and what comes back is right
globalThis.__HAIR_WORKER='x';globalThis.Blob=class{};globalThis.URL.createObjectURL=()=>'';let sent=[];let W;globalThis.Worker=class{constructor(){W=this;}postMessage(m){if(!m.H)sent.push(m);}};
const {hairFor,hairStats}=await import('./src/hairFor.js');const H={sex:'f',gi:{}},me={},ask=(k,w=me)=>hairFor(H,new Float32Array([k]),null,'a',{len:1},null,w);
const P=[1,2,3,4,5].map(k=>ask(k)),other=ask(9,{});const done=m=>{W.onmessage({data:{n:m.n,d:'hair'+m.V[0]}});return new Promise(r=>setTimeout(r));};
let ok=sent.length===2;await done(sent[0]);await done(sent[1]);ok=ok&&sent.length===3&&sent[2].V[0]===5;await done(sent[2]);const R=await Promise.all([...P,other]);console.log(ok&&JSON.stringify(R)==='["hair1",null,null,null,"hair5","hair9"]'&&ask(5)==='hair5'?'PASS':(process.exitCode=1,'FAIL'),JSON.stringify(R),sent.map(m=>m.V[0]),hairStats);
const again=ask(3);await done(sent[3]);console.log(await again==='hair3'?'PASS':(process.exitCode=1,'FAIL'),'an overtaken one can be asked for again');
