// The game's files stay on the device (2026-12-19): the app's browser keeps only a small cache (Android's WebView: about 20 MB), so every
// opening of the app downloaded the city again, ~200 MB. Every built file is named by its content (a/<hash>.<ext>, never changes), so it
// is kept in the page's own storage the first time and read from there after that. Files a newer build no longer names are removed.
// Nothing here can stop a load: no storage, a full disk or a bad entry falls back to the network.
const NAME='ec-files',RE=/\/a\/[0-9a-f]{16}\.\w+$/;
export const keepStats={hit:0,net:0,on:false};
export function startKeep(pack){if(typeof caches==='undefined'||typeof window==='undefined'||/[?&]keep=0/.test(location.search)||(/[?&]q=low/.test(location.search)&&!/[?&]keep=1/.test(location.search)))return false;   // the build machine's checks: its disk is memory
  const net=window.fetch.bind(window);let box=null;const open=()=>box||(box=caches.open(NAME));
  window.fetch=async(req,init)=>{const u=new URL(typeof req==='string'?req:req&&req.url||String(req),location.href);
    if(u.origin!==location.origin||!RE.test(u.pathname)||(init&&init.method&&init.method!=='GET'))return net(req,init);
    let c=null;try{c=await open();const have=await c.match(u.href);if(have){keepStats.hit++;return have;}}catch(e){c=null;}
    const r=await net(req,init);keepStats.net++;
    if(c&&r.ok&&r.status===200){const copy=r.clone();c.put(u.href,copy).catch(()=>{});}return r;};
  keepStats.on=true;
  // once the game is up: drop what this build doesn't use
  setTimeout(async()=>{try{const c=await open(),want=new Set(Object.values(pack||{}).map(v=>new URL(v,location.href).href));
    for(const k of await c.keys())if(!want.has(k.url))await c.delete(k);if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(e){}},60000);
  return true;}
if(typeof window!=='undefined')window.__keep=keepStats;
