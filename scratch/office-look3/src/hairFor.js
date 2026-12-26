// One head of hair, grown beside the game instead of in it (owner, 2026-12-26: "i dont want my game or achine to lag"): A.R.A.'s took seconds of held picture every time somebody walked up to
// her. It is made on a second thread, and the last few are kept, so coming back to somebody costs nothing. No thread to be had, or it fails: grown here as before.
import {growHair,rideHead} from './strandGrow.js';
/* global __HAIR_WORKER */
const KEEP=6,kept=new Map(),asks=new Map(),told=new Set();let w,n=0;
export const hairStats={worker:0,here:0,kept:0};
function hash(a){let h=2166136261;const u=new Uint32Array(a.buffer,a.byteOffset,a.byteLength>>2);for(let i=0;i<u.length;i++)h=Math.imul(h^u[i],16777619);return h>>>0;}
function thread(){if(w!==undefined)return w;w=null;if(typeof __HAIR_WORKER!=='string'||typeof Worker==='undefined')return w;
  try{const u=URL.createObjectURL(new Blob([__HAIR_WORKER],{type:'text/javascript'}));w=new Worker(u);w.onmessage=e=>{const a=asks.get(e.data.n);if(!a)return;asks.delete(e.data.n);e.data.err?a.no(new Error(e.data.err)):a.ok(e.data.d);};
    w.onerror=e=>{console.warn('hair thread failed, growing it here',e.message);w=null;for(const a of asks.values())a.no(new Error('hair thread'));asks.clear();};}catch(e){console.warn('no hair thread',e&&e.message);w=null;}
  return w;}
const here=(H,V,N,id,o,to)=>{hairStats.here++;const d=growHair(H,V,N,id,o);if(to)rideHead(d.position,V,to);return d;};
// the sums themselves, or a promise of them. who = whose hair: while one of theirs is growing only the newest wish waits behind it (a slider being pulled asks many times a second);
// one that was overtaken comes back as null
const busy=new Map();
export function hairFor(H,V,N,id,o,to,who=null){const key=[H.sex,id,o.len,o.detail,o.out,o.side,o.arms?JSON.stringify([...o.arms]):'',hash(V),to?hash(to):0].join('|');
  if(kept.has(key)){const d=kept.get(key);kept.delete(key);kept.set(key,d);hairStats.kept++;return d;}
  const keep=d=>{kept.set(key,d);while(kept.size>KEEP)kept.delete(kept.keys().next().value);return d;},t=thread();if(!t)return keep(here(H,V,N,id,o,to));
  if(!told.has(H.sex)){told.add(H.sex);t.postMessage({sex:H.sex,H:{tri:H.tri,reg:H.reg,gi:{...H.gi}}});}
  const grow=()=>{hairStats.worker++;return new Promise((ok,no)=>{const k=++n;asks.set(k,{ok,no});t.postMessage({n:k,sex:H.sex,V,N,id,o,to});}).then(keep,()=>keep(here(H,V,N,id,o,to)));},
    after=()=>{const q=busy.get(who);if(!q)return;if(q.next){const f=q.next;q.next=null;f.go();}else busy.delete(who);};let p;
  const q=who&&busy.get(who);if(q){if(q.next)q.next.drop();p=new Promise(ok=>{q.next={go:()=>ok(grow().finally(after)),drop:()=>{kept.delete(key);ok(null);}};});}
  else{if(who)busy.set(who,{next:null});p=grow().finally(()=>who&&after());}
  keep(p);return p;}
if(typeof window!=='undefined')window.__hair=hairStats;
