// node road-audit.mjs : what stands in the way along every road between the places, up to the houses in the hills, and how much of the land is open
import {launch,pageUrl} from './lib.mjs';import {readFileSync} from 'fs';const b=await launch({w:320,h:180,port:9485});if(!await b.open(pageUrl()+'?q=low&capture=1&t=12'))throw new Error(b.errors.join('|'));
const code=()=>{const g=window.__game,n=g.nav||g.world.nav,out=[],H=g.HERE;
  for(const w of g.WAYS){if(w.area||w.kind==='path')continue;const hw=w.k.hw;for(let i=0;i<w.pts.length;i++){const p=w.pts[i];H.y=99;H.y=g.groundY(p.x,p.z);
    for(const o of [-hw+1,-hw/2,0,hw/2,hw-1]){const x=p.x+p.nx*o,z=p.z+p.nz*o;if(!n.free(x,z)){const k=n.iz(z)*n.w+n.ix(x);
      out.push(w.name+' @'+Math.round(p.s)+'/'+Math.round(w.len)+' off '+o.toFixed(1)+' ('+x.toFixed(0)+','+z.toFixed(0)+') walk '+n.walk[k]+' wall '+n.wall(x,z)+' open '+p.open+' h '+p.h.toFixed(1)+' '+JSON.stringify((n.shape.get(k)||[]).slice(0,2).map(r=>r.slice(0,4).map(v=>+v.toFixed(1)))));}}}}
  H.y=0;let all=0,shut=0,wet=0;const M=[];for(let z=-2850;z<1950;z+=60){let s='';for(let x=-2590;x<2990;x+=60){all++;const f=n.free(x,z);if(!f)shut++;s+=f?(g.groundY(x,z)>3?'^':'.'):'#';}M.push(s);}
  return out.length+'\n'+out.join('\n')+'\nLAND shut '+shut+'/'+all+'\n'+M.join('\n');};
console.log(await b.ev('('+code+')()'));b.close();process.exit(0);
