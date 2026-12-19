// node test-keep.mjs : the game's files stay on the device: a second opening reads them from there, not the network (keep.js). ?q=low
import {launch,pageUrl} from './lib.mjs';let bad=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)bad++;};
const b=await launch({w:320,h:180,port:9523}),U=pageUrl()+'?q=low&stream=1&t=14&keep=1';
await b.open(U);let s=JSON.parse(await b.ev('new Promise(r=>setTimeout(()=>r(JSON.stringify(window.__keep)),3000))'));ok(s.on&&s.net>50,'first opening downloads '+JSON.stringify(s));
await b.open(U);s=JSON.parse(await b.ev('JSON.stringify(window.__keep)'));ok(s.hit>50&&s.net<s.hit*.1,'second opening comes from the device '+JSON.stringify(s));
ok(!b.errors.length,'no page errors '+b.errors.slice(0,2).join(' | ').slice(0,400));
b.close();console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
