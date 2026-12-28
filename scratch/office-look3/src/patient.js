// A slow or shaky connection (owner, 2026-12-28: everything inside the circle must be ready when the game opens). Every built file (a/<hash>.<ext>) is asked for patiently: a download that breaks off
// goes on from where it had got to, one where nothing at all has come in for 25 s is asked for again, five times in a row with nothing new before the file counts as lost. As long as anything
// arrives nobody gives up. The opening (main.js) asks here whether files are still coming before it stops waiting.
import * as THREE from 'three';
// patient(net) -> a fetch like the one it was given. Whole in itself: the model threads (unpack.js) run a copy of it. tell: called now and then while bytes come in
export function patient(net,tell,o={}){const STALL=o.stall||25000,TRIES=o.tries||5,REST=o.rest||500,now=()=>performance.now(),wait=ms=>new Promise(r=>setTimeout(r,ms)),open=new Set();let told=-1e9,dog=0;
  // flying: files on their way; last: when the last piece of any of them came; again / lost: asked for once more / given up
  const A={flying:0,last:now(),again:0,lost:0};const got=()=>{A.last=now();if(tell&&A.last-told>1000){told=A.last;tell();}};
  // only when nothing comes in at all: on a slow line one file waits its turn behind the others
  const begin=()=>{if(!A.flying++)A.last=now();if(!dog)dog=setInterval(()=>{const t=now();if(t-A.last<STALL)return;let n=0;for(const c of open)if(t-c.at>=STALL){n++;c.ac.abort();}if(n)A.last=t;},STALL/10);},end=()=>{if(!--A.flying){clearInterval(dog);dog=0;}};
  const ask=async(u,init,from)=>{const c={ac:new AbortController(),at:now()};open.add(c);try{const r=await net(u,{...init,...(from?{headers:{Range:'bytes='+from+'-'}}:{}),signal:c.ac.signal});got();return [r,c];}catch(e){open.delete(c);throw e;}};
  A.fetch=async(u,init)=>{begin();let r,c,t=0;for(;;){try{[r,c]=await ask(u,init,0);if(r.status<500||++t>=TRIES)break;open.delete(c);if(r.body)r.body.cancel().catch(()=>{});}catch(e){if(++t>=TRIES){A.lost++;end();throw e;}}A.again++;await wait(REST*2**t);}
    if(!r.ok||!r.body){if(!r.ok)A.lost++;open.delete(c);end();return r;}
    const H=new Headers(r.headers),zip=H.get('content-encoding');if(zip){H.delete('content-encoding');H.delete('content-length');}
    let R=r.body.getReader(),n=0,skip=0,over=false;t=0;const fin=()=>{if(over)return;over=true;open.delete(c);end();};
    return new Response(new ReadableStream({async pull(k){for(;;){try{const {done,value}=await R.read();if(done){fin();return k.close();}got();let v=value;if(skip){if(v.length<=skip){skip-=v.length;continue;}v=v.subarray(skip);skip=0;}n+=v.length;t=0;return k.enqueue(v);}
      catch(e){let err=e;for(;;){open.delete(c);if(over)return;if(++t>=TRIES){A.lost++;fin();return k.error(err);}A.again++;await wait(REST*2**t);
        try{const [q,d]=await ask(u,init,zip?0:n);c=d;if(!q.ok||!q.body)throw new Error('HTTP '+q.status);R=q.body.getReader();skip=q.status===206?0:n;break;}catch(x){err=x;}}}}},
      cancel(w){fin();return R.cancel(w);}},{highWaterMark:0}),{status:r.status,statusText:r.statusText,headers:H});};
  A.heard=()=>{A.last=now();};return A;}
// when the opening stops waiting: quiet = ms since anything changed or any piece of a file came in, coming = files still on their way (each comes in or is lost in the end), since = ms since the last piece
export const giveUp=(quiet,coming,since,cap)=>coming?quiet>240000:quiet>15000||since>cap;
const FILE=/\/a\/[0-9a-f]{16}\.\w+$/;let photos=0;
export const ear=[];   // who else wants to know that files are coming in: the model threads
const page=typeof window!=='undefined'&&window.fetch?patient(window.fetch.bind(window),()=>{for(const f of ear)f();}):null;
export const air={get coming(){return (page?page.flying:0)+photos;},get last(){return page?page.last:0;},heard(){if(page)page.heard();},get again(){return page?page.again:0;},get lost(){return page?page.lost:0;}};
if(page){const plain=window.fetch.bind(window);
  window.fetch=(req,init)=>{const s=typeof req==='string'?req:req&&req.url||String(req),m=init&&init.method||req&&req.method||'GET';let f=false;try{const u=new URL(s,location.href);f=u.origin===location.origin&&FILE.test(u.pathname);}catch(e){}
    return !f||m!=='GET'||init&&init.signal?plain(req,init):page.fetch(req,init);};
  // a photo that comes as an ordinary picture says nothing while it is on its way: it counts as coming, and one that fails is asked for again
  const load=THREE.ImageLoader.prototype.load;THREE.ImageLoader.prototype.load=function(u,ok,step,no){if(/^(data|blob):/.test(u||''))return load.call(this,u,ok,step,no);let t=0;photos++;const L=this,go=()=>load.call(L,u,x=>{photos--;page.heard();if(ok)ok(x);},step,e=>{if(++t<5){setTimeout(go,500*2**t);return;}photos--;if(no)no(e);});return go();};
  window.__air=air;}
