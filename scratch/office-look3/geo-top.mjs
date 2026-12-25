// Which shapes hold the memory where he stands:  node geo-top.mjs [query extra]   (sizes in MB; one line per mesh name family)
import {launch,pageUrl,availMB} from './lib.mjs';
const b=await launch({w:320,h:180,port:9614});
try{await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=15&people=0'+(process.argv[2]||''));await b.ev('window.__game.pause(true);1');
const r=JSON.parse(await b.ev(`(()=>{const g=window.__game,bufs=new Set(),by={},seen=new Set(),at={};let tot=0;g.scene.traverse(o=>{const q=o.geometry;if(!q||seen.has(q))return;seen.add(q);let n=0;for(const [k,a] of Object.entries(q.attributes)){const arr=(a.data||a).array;if(arr&&!bufs.has(arr)){bufs.add(arr);n+=arr.byteLength;at[k+' '+arr.constructor.name]=(at[k+' '+arr.constructor.name]||0)+arr.byteLength/1e6;}}if(q.index&&q.index.array&&!bufs.has(q.index.array)){bufs.add(q.index.array);n+=q.index.array.byteLength;at['index '+q.index.array.constructor.name]=(at['index '+q.index.array.constructor.name]||0)+q.index.array.byteLength/1e6;}
let p=o,path=[];while(p&&path.length<3){path.unshift((p.name||p.type).slice(0,34));p=p.parent;}const k=path.join('/')+(o.isBatchedMesh?' [batch]':'');const e=by[k]||(by[k]=[0,0,0]);e[0]+=n/1e6;e[1]++;e[2]+=q.attributes.position?q.attributes.position.count:0;tot+=n/1e6;});
return JSON.stringify({tot,at,top:Object.entries(by).sort((a,b)=>b[1][0]-a[1][0]).slice(0,45)});})()`));
console.log('total',r.tot|0,'free',availMB());console.log(Object.entries(r.at).map(([k,v])=>k+' '+v.toFixed(0)).join(' | '));for(const [k,[mb,n,v]] of r.top)console.log(mb.toFixed(1).padStart(7),String(n).padStart(4),String(v).padStart(9),k);
}catch(e){console.log('FAIL',String(e).slice(0,300));}finally{b.close();}process.exit(0);
