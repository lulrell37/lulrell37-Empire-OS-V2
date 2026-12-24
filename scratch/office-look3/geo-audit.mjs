// node geo-audit.mjs : what the shapes in memory weigh (once each), by attribute and by owner; how many objects recompute their matrices every frame; textures kept as pictures
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:320,h:180,port:9488});if(!await b.open(pageUrl()+'?q=low&capture=1&t=12'))throw new Error(b.errors.join('|'));
const code=()=>{const g=window.__game,S=g.scene,seen=new Set(),arr=new Set(),by={},own={},big=[],tx=new Set();let tx_=0,objs=0,auto=0,skins=0;
  S.traverse(o=>{objs++;if(o.matrixAutoUpdate)auto++;if(o.isSkinnedMesh)skins++;const q=o.geometry;let t=o;while(t.parent&&t.parent!==S)t=t.parent;const root=(t.name||t.type)+(t.children.length&&/^area:/.test(t.name)?'':'');
    for(const m of [o.material].flat())if(m)for(const k in m){const v=m[k];if(v&&v.isTexture&&!tx.has(v.source)){tx.add(v.source);const i=v.image;if(i&&i.width){const c=i.data?i.data.byteLength:i.width*i.height*4;tx_+=c;}}}
    if(!q||seen.has(q))return;seen.add(q);let n=0;for(const [k,a] of [...Object.entries(q.attributes),['index',q.index]]){if(!a)continue;const A=a.array||(a.data&&a.data.array);if(!A||arr.has(A.buffer))continue;arr.add(A.buffer);n+=A.buffer.byteLength;const key=k+' '+A.constructor.name.replace('Array','');by[key]=(by[key]||0)+A.buffer.byteLength;}
    own[root]=(own[root]||0)+n;big.push([n,o.name||root,root]);});
  const M=v=>Math.round(v/1e5)/10,T=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>k+' '+M(v)).join(', ');
  return ['objects '+objs+', recomputing their matrix every frame '+auto+', skinned '+skins,'textures as pictures '+M(tx_)+' MB in '+tx.size,'by attribute (MB): '+T(by,16),'by owner (MB): '+T(own,34),'biggest: '+big.sort((a,b)=>b[0]-a[0]).slice(0,25).map(b=>b[1]+' '+M(b[0])+(b[1]===b[2]?'':' ['+b[2]+']')).join(', ')].join('\n');};
console.log(await b.ev('('+code+')()'));b.close();process.exit(0);
