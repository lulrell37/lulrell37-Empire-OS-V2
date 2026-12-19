// node nodes.mjs : what every picture has to walk through and draw downtown (with the shadows his device has): objects, matrices, draws, triangles
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:160,h:90,port:9477});
try{await b.open(pageUrl()+'?q=low&shadows=1&t=11'+(process.env.Q||''));
console.log(await b.ev(`(async()=>{const g=window.__game,r=g.renderer,wait=ms=>new Promise(s=>setTimeout(s,ms));g.pause(true);g.cars.sim.max=120;for(let i=0;i<30;i++){g.step(.05);g.render(.05);if(i%5===4)await wait(30);}
const tot={all:0,auto:0,hidden:0,mesh:0},top={};const walk=(o,k,vis)=>{tot.all++;if(o.matrixAutoUpdate)tot.auto++;if(!vis||!o.visible)tot.hidden++;if(o.isMesh)tot.mesh++;const t=top[k]=top[k]||{n:0,auto:0,vis:0,waw:0};t.n++;if(o.matrixAutoUpdate)t.auto++;if(vis&&o.visible)t.vis++;if(o.matrixWorldAutoUpdate)t.waw++;for(const c of o.children)walk(c,k,vis&&o.visible);};
for(const c of g.scene.children)for(const d of (c.children.length&&/^area:/.test(c.name)?c.children:[c]))walk(d,(/^area:/.test(c.name)?c.name+'/':'')+(d.name||d.type).slice(0,30),c.visible&&(d===c||d.visible||true));
const T=[];const orig=r.render.bind(r);r.info.autoReset=false;
// per pass: draws and triangles
const passes=[];r.render=(s,c)=>{const a={...r.info.render};const t=performance.now();orig(s,c);passes.push({s:s.name||s.type,c:c.type,calls:r.info.render.calls-a.calls,tris:r.info.render.triangles-a.triangles,ms:+(performance.now()-t).toFixed(1)});};
for(let i=0;i<2;i++){r.info.reset();passes.length=0;g.step(.03);r.shadowMap.needsUpdate=i===0;g.render(.03);T.push({shadow:i===0,calls:r.info.render.calls,tris:r.info.render.triangles,passes:passes.slice()});}
const um=g.scene.updateMatrixWorld.bind(g.scene);let t0=performance.now();for(let i=0;i<50;i++)um();const mat=(performance.now()-t0)/50;
const steps=[];t0=performance.now();for(let i=0;i<60;i++)g.step(.016);const st=(performance.now()-t0)/60;
return JSON.stringify({tot,mat:+mat.toFixed(2),step:+st.toFixed(2),T,top:Object.entries(top).sort((a,b)=>b[1].n-a[1].n).slice(0,24)});})()`));}finally{b.close();}process.exit(0);
