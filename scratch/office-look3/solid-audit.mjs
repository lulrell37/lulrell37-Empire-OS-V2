// node solid-audit.mjs [area x z r] : what stands on the ground near a place that he could walk through: every drawn thing over 45 cm high whose middle is free on the walking map
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:320,h:180,port:9479});
if(!await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11'))throw new Error(b.errors.join('|'));
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;${js}})().then(x=>JSON.stringify(x??null))`));
await J(`g.pause(true)`);
const SP=[['city',0,-8,150],['suburbs',0,150,120],['midtown',66,-330,110]];
for(const [a,x,z,r] of SP){const o=await J(`const t0=performance.now();${a==='city'?'':`g.goArea('${a}');`}for(let i=0;i<500&&(g.area!=='${a}');i++){g.step(.05);await new Promise(r=>setTimeout(r,20));}g.P.x=${x};g.P.z=${z};g.P.mode='city';for(let i=0;i<50;i++){g.step(.1);await new Promise(r=>setTimeout(r,40));}
 const nav=g.world.nav,out={},n0={};let seen=0;const T=g.scene.position.constructor,v=new T(),M=g.scene.matrix.constructor,m=new M();const B={};
 const box=(geo)=>{if(!geo.boundingBox)geo.computeBoundingBox();return geo.boundingBox;};
 const one=(name,geo,mw)=>{const bb=box(geo);let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;for(let i=0;i<8;i++){v.set(i&1?bb.max.x:bb.min.x,i&2?bb.max.y:bb.min.y,i&4?bb.max.z:bb.min.z).applyMatrix4(mw);x0=Math.min(x0,v.x);x1=Math.max(x1,v.x);y0=Math.min(y0,v.y);y1=Math.max(y1,v.y);z0=Math.min(z0,v.z);z1=Math.max(z1,v.z);}
  const cx=(x0+x1)/2,cz=(z0+z1)/2;if(Math.hypot(cx-(${x}),cz-(${z}))>${r}||x1-x0>7||z1-z0>7)return;const gy=g.groundY?g.groundY(cx,cz):0;if(y1<gy+.45||y0>gy+1.1)return;seen++;if(nav.free(cx,cz)){const o=out[name]=out[name]||{n:0,s:[+(x1-x0).toFixed(1),+(y1-gy).toFixed(1),+(z1-z0).toFixed(1)],at:[+cx.toFixed(1),+cz.toFixed(1)]};o.n++;}};
 g.scene.traverseVisible(o=>{if(!o.geometry||!(o.isMesh)||o.isSkinnedMesh)return;let nm=[],p=o;while(p&&p!==g.scene){if(p.name)nm.push(p.name);p=p.parent;}nm=nm.slice(0,3).join('<').slice(0,70);if(o.isInstancedMesh){for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);m.premultiply(o.matrixWorld);one(nm,o.geometry,m);}}else one(nm,o.geometry,o.matrixWorld);});
 return {seen,list:Object.entries(out).sort((a,b)=>b[1].n-a[1].n).slice(0,60).map(([k,o])=>k+' x'+o.n+' '+o.s+' @'+o.at),area:g.area}`);console.log('==',a,o.area,o.seen);for(const l of o.list)console.log(l);}
b.close();process.exit(0);
