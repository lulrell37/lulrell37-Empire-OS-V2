// Nothing is in memory unless he is there (owner, 2026-12-27: "Nothing should be in memeory unless im there"). The land, roads and buildings of every place are made for the whole
// map when the game opens. The graphics card already let a place go when he left it (areas.js freeGPU), but the page kept every shape. Here the shapes of the places he is not in are
// written to the device's own storage (the browser's cache, on disk) and leave the page; on his way back they are read in again before anything of that place is shown: number for
// number the same, so the picture can't change. A device without that storage keeps them (ok = false).
// Only shapes: where things stand, who lives there, what he may walk on are plain numbers elsewhere and stay.
import {freshBuffers} from './sendShapes.js';
const PIECE=4e6,SMALL=1024,BOX='empire-places-',EMPTY=new Map();
const empty=T=>EMPTY.get(T)||(EMPTY.set(T,new T(0)),EMPTY.get(T));
const breath=()=>new Promise(r=>setTimeout(r,0));
function sum(b){const w=new Uint32Array(b.buffer,0,b.byteLength>>2);let h=2166136261,k=40503;for(let i=0;i<w.length;i++){h=Math.imul(h^w[i],16777619);k=Math.imul(k+w[i],2654435761)^(k>>>15);}return (h>>>0).toString(36)+(k>>>0).toString(36)+'-'+b.byteLength;}
export class Park{
  // groups() = every group that belongs to a place; wanted(place) = drawn, or he is on his way there
  constructor({scene,groups,wanted}){Object.assign(this,{scene,groups,wanted});this.packs=[];this.ok=typeof caches!=='undefined';this.box=null;this.running=false;this.stats={ms:{},out:0,left:{}};this.coming=new Map();}
  async open(){if(!this.ok||this.box)return this.box;try{const me=BOX+[...document.scripts].map(s=>s.src.split('/').pop()).filter(Boolean).join('.');for(const k of await caches.keys())if(k.startsWith(BOX)&&k!==me)await caches.delete(k);
      this.box=await caches.open(me);if((await this.box.keys()).length>500){await caches.delete(me);this.box=await caches.open(me);}}catch(e){this.ok=false;console.warn('no storage for the places far off',e&&e.message);}return this.box;}
  isAway(a){return this.packs.some(p=>p.areas.has(a));}
  bytes(){return this.packs.reduce((n,p)=>n+p.bytes,0);}
  // the places that aren't wanted are marked, so the batches (merge.js) let go of their pieces, and an array only they use is put away
  async settle(){if(!this.ok||this.running)return;this.running=true;try{if(!await this.open())return;
      const off=a=>!this.wanted(a);for(const g of this.groups())g.userData.parked=off(g.userData.area);
      const A=new Map(),not=new Set(),stack=[[this.scene,null]];let n=0;
      while(stack.length){const [o,up]=stack.pop();let a=up;if(o.userData.isAreaSub)a=o.userData.area;const g=o.geometry;
        if(g&&g.attributes){const free=a!=null&&off(a)&&!o.isSkinnedMesh&&!o.isBatchedMesh&&!g.isInstancedBufferGeometry&&!o.userData.mg;
          const put=t=>{if(!t.array||!t.array.length)return;if(!free||t.usage===35048){not.add(t.array);return;}let s=A.get(t.array);if(!s)A.set(t.array,s={areas:new Set(),who:new Set(),geos:new Set()});s.areas.add(a);s.who.add(t);s.geos.add(g);};
          if(free&&!g.boundingSphere)g.computeBoundingSphere();for(const k in g.attributes){const t=g.attributes[k];put(t.isInterleavedBufferAttribute?t.data:t);}if(g.index)put(g.index);for(const k in g.morphAttributes)for(const t of g.morphAttributes[k])not.add(t.array);}
        for(const c of o.children)stack.push([c,a]);if(++n%1200===0)await breath();}
      const by=new Map();for(const [arr,s] of A){if(not.has(arr)||arr.byteLength<SMALL)continue;const k=[...s.areas].sort().join();let l=by.get(k);if(!l)by.set(k,l=[]);l.push({arr,...s});}
      A.clear();for(const [k,L] of by){let i=0;const areas=new Set(k.split(','));
        while(i<L.length){let m=0;const part=[];while(i<L.length&&(!part.length||m+L[i].arr.byteLength<PIECE)){const q=L[i];L[i++]=null;q.at=m;m+=Math.ceil(q.arr.byteLength/8)*8;part.push(q);}
          const buf=new Uint8Array(m);for(const q of part)buf.set(new Uint8Array(q.arr.buffer,q.arr.byteOffset,q.arr.byteLength),q.at);const url='/place/'+sum(buf);await breath();
          if(!await this.box.match(url))await this.box.put(url,new Response(new Blob([buf])));
          if([...areas].some(a=>this.wanted(a)))break;   // he turned round meanwhile: this one stays
          this.packs.push({areas,url,bytes:m,L:part.map(q=>({T:q.arr.constructor,at:q.at,n:q.arr.length,who:q.who,geos:q.geos}))});this.stats.out++;
          for(const q of part){for(const t of q.who)t.array=empty(q.arr.constructor);for(const g of q.geos)g.dispose();q.arr=null;}await breath();}}
    }catch(e){console.warn('places not put away',e&&e.message);this.ok=this.packs.length>0;}finally{this.running=false;}}
  // he is on his way to a: its shapes come back. Nothing of it is shown before this is done
  back(a){if(this.coming.has(a))return this.coming.get(a);const t0=performance.now();const p=(async()=>{for(;;){const k=this.packs.find(p=>p.areas.has(a));if(!k)break;if(!k.p)k.p=this.read(k);await k.p;}
      for(const g of this.groups())if(g.userData.area===a)g.userData.parked=false;this.stats.ms[a]=Math.round(performance.now()-t0);})().finally(()=>this.coming.delete(a));this.coming.set(a,p);return p;}
  async read(k){let r=null;for(let i=0;i<3&&!r;i++){r=await this.box.match(k.url).catch(()=>null);if(!r)await new Promise(r=>setTimeout(r,200));}
    if(!r){k.p=null;throw new Error('a place could not be read back');}const buf=await r.arrayBuffer();
    for(const e of k.L){const arr=new e.T(buf,e.at,e.n);for(const t of e.who)t.array=arr;for(const g of e.geos)freshBuffers(g);}
    const i=this.packs.indexOf(k);if(i>=0)this.packs.splice(i,1);await breath();}
}
