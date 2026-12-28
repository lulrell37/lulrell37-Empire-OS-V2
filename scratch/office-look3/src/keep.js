// The game's files stay on the device (2026-12-19): the app's browser keeps only a small cache (Android's WebView: about 20 MB), so every
// opening of the app downloaded the city again, ~200 MB. Every built file is named by its content (a/<hash>.<ext>, never changes), so it
// is kept in the page's own storage the first time and read from there after that. Files a newer build no longer names are removed.
// Nothing here can stop a load: no storage, a full disk or a bad entry falls back to the network.
const NAME='ec-files',RE=/\/a\/[0-9a-f]{16}\.\w+$/;
export const keepStats={hit:0,net:0,on:false};
// The page's own read must never fail because the store refused the file (full, or the file is too big for it): the store and the page read the same download, and when the store gave up in the
// middle the page got "network error" (2026-12-28). Then the rest is asked for once more, straight from the net, from where it had got to
function sure(r,again){let R=r.body.getReader(),n=0,twice=false;return new Response(new ReadableStream({async pull(c){for(;;){try{const {done,value}=await R.read();if(done)return c.close();n+=value.length;return c.enqueue(value);}
    catch(e){if(twice)return c.error(e);twice=true;keepStats.again=(keepStats.again||0)+1;try{const q=await again();if(!q.ok||!q.body)return c.error(e);R=q.body.getReader();let skip=n;while(skip>0){const x=await R.read();if(x.done)return c.error(e);if(x.value.length>skip){const v=x.value.subarray(skip);n+=v.length;skip=0;return c.enqueue(v);}skip-=x.value.length;}}catch(x){return c.error(x);}}}},cancel(w){return R.cancel(w);}},{highWaterMark:0}),{status:r.status,statusText:r.statusText,headers:r.headers});}
export function startKeep(pack){if(typeof caches==='undefined'||typeof window==='undefined'||/[?&]keep=0/.test(location.search)||(/[?&]q=low/.test(location.search)&&!/[?&]keep=1/.test(location.search)))return false;   // the build machine's checks: its disk is memory
  const net=window.fetch.bind(window);let box=null,full=false;const open=()=>box||(box=caches.open(NAME));
  window.fetch=async(req,init)=>{const u=new URL(typeof req==='string'?req:req&&req.url||String(req),location.href);
    if(u.origin!==location.origin||!RE.test(u.pathname)||(init&&init.method&&init.method!=='GET'))return net(req,init);
    let c=null;try{c=await open();const have=await c.match(u.href);if(have){keepStats.hit++;return have;}}catch(e){c=null;}
    const r=await net(req,init);keepStats.net++;
    if(!(c&&r.ok&&r.status===200&&r.body)||full)return r;const copy=r.clone();c.put(u.href,copy).catch(e=>{keepStats.refused=(keepStats.refused||0)+1;keepStats.why=String(e&&e.name||e);if(e&&e.name==='QuotaExceededError')full=true;});return sure(r,()=>net(req,init));};
  keepStats.on=true;
  // once the game is up: drop what this build doesn't use
  setTimeout(async()=>{try{const c=await open(),want=new Set(Object.values(pack||{}).map(v=>new URL(v,location.href).href));
    for(const k of await c.keys())if(!want.has(k.url))await c.delete(k);if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}},60000);
  return true;}
if(typeof window!=='undefined')window.__keep=keepStats;
