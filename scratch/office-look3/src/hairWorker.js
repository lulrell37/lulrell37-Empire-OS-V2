// Grows hair on its own thread (hairFor.js starts it; build.mjs and js-build.mjs pack this file into the game as text, `__HAIR_WORKER`).
import {growHair,rideHead} from './strandGrow.js';
const H=new Map();
self.onmessage=e=>{const m=e.data;if(m.H){H.set(m.sex,m.H);return;}
  try{const d=growHair(H.get(m.sex),m.V,m.N,m.id,m.o);if(m.to)rideHead(d.position,m.V,m.to);const T=new Set();for(const k in d)if(ArrayBuffer.isView(d[k]))T.add(d[k].buffer);self.postMessage({n:m.n,d},[...T]);}
  catch(x){self.postMessage({n:m.n,err:String(x&&x.message||x)});}};
