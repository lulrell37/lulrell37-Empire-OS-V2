// node test-patient.mjs : files over a bad connection (src/patient.js), against a small server that behaves badly. No browser.
import http from 'http';import {patient,giveUp} from './src/patient.js';let bad=0;const ok=(c,m)=>{if(!c)bad++;console.log((c?'PASS ':'FAIL ')+m);},W=ms=>new Promise(r=>setTimeout(r,ms));
const N=60000,DATA=Buffer.alloc(N);for(let i=0;i<N;i++)DATA[i]=(i*7+(i>>8))&255;const seen={};
const S=http.createServer(async(q,r)=>{const k=q.url.slice(1),n=seen[k]=(seen[k]||0)+1,m=/bytes=(\d+)-/.exec(q.headers.range||''),at=m?+m[1]:0,D=DATA.subarray(k==='norange'?0:at),head=()=>r.writeHead(m&&k!=='norange'?206:200,{'content-length':D.length});r.on('error',()=>{});
  if(k==='gone'){r.writeHead(404);return r.end();}if(k==='busy'&&n<3){r.writeHead(503);return r.end('x');}if(k==='dead')return q.socket.destroy();if(k==='never')return;
  if(k==='silent'&&n===1){head();r.write(D.subarray(0,20000));return;}if(k==='late'&&n===1)return;
  if((k==='cut'||k==='norange')&&n<4){head();r.write(D.subarray(0,(k==='norange'?n:1)*10000));await W(30);return r.destroy();}
  if(k==='slow'){head();for(let i=0;i<D.length;i+=4000){r.write(D.subarray(i,i+4000));await W(60);}return r.end();}
  head();r.end(D);});await new Promise(r=>S.listen(0,'127.0.0.1',r));const U='http://127.0.0.1:'+S.address().port+'/';
let ticks=0;const A=patient(fetch,()=>ticks++,{stall:400,rest:10});
const same=b=>b.byteLength===N&&Buffer.compare(Buffer.from(b),DATA)===0,get=async k=>{try{const r=await A.fetch(U+k);return r.ok?await r.arrayBuffer():r.status;}catch(e){return 'lost';}};
ok(same(await get('plain')),'an ordinary file comes as it is');
{const t=Date.now(),b=await get('slow');ok(same(b)&&seen.slow===1&&Date.now()-t>800,`a slow file (${Date.now()-t} ms, twice the limit for silence) is asked for once and comes whole`);}
ok(same(await get('cut'))&&seen.cut===4,'cut off three times: goes on from where it was, whole in the end, asked '+seen.cut+' times');
ok(same(await get('norange')),'the same from a server that always starts at the beginning');
ok(same(await get('silent'))&&seen.silent===2,'goes silent half way: asked again, whole');
ok(same(await get('late'))&&seen.late===2,'never answers the first time: asked again, whole');
ok(same(await get('busy'))&&seen.busy===3,'the server is busy twice: whole the third time');
ok(await get('gone')===404&&seen.gone===1,'a file that does not exist: told at once, not asked again');
ok(await get('dead')==='lost'&&seen.dead===5,'nothing there at all: lost after five tries');
{const p=get('late2slow'),q=get('slow');await Promise.all([p,q]);}
{seen.late=0;const t=Date.now(),[a,b]=await Promise.all([get('late'),get('slow')]);ok(same(a)&&same(b)&&Date.now()-t>900,'one file waits its turn while another comes in: not cut off early');}
ok(A.flying===0,'nothing is counted as coming any more: '+A.flying);ok(ticks>0,'the threads are told that something comes in');
{const p=get('never');await W(100);ok(A.flying===1,'a file without an answer counts as coming');ok(await p==='lost'&&A.flying===0,'...until it is lost');}
const s=1000;ok(!giveUp(60*s,true,60*s,75*s),'the opening: a file on its way, nothing new for 60 s: it waits');ok(!giveUp(14*s,false,14*s,75*s),'nothing coming, 14 s: it waits');ok(giveUp(16*s,false,16*s,75*s),'nothing coming, nothing new for 16 s: it opens');
ok(!giveUp(1*s,true,1*s,75*s),'pieces coming in after minutes: it waits');ok(giveUp(1*s,false,76*s,75*s),'everything in for 76 s and still changing: it opens');ok(giveUp(241*s,true,241*s,75*s),'four minutes without a single byte: it opens');
S.closeAllConnections();S.close();console.log(bad?bad+' FAILED':'ALL PASS');process.exit(bad?1:0);
