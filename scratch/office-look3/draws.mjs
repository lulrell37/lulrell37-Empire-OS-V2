// node draws.mjs [area ...] : what every draw call on the screen belongs to, at q=low. GROUP depth: DEPTH=2. A check, no pictures.
// Each area: at its entrance, looking along the way he arrives, then the busiest of 8 headings.
import {launch} from './lib.mjs';import os from 'os';
const b=await launch({w:+process.env.W||320,h:(+process.env.W||320)*9/16,port:9466});
const dog=setInterval(()=>{if(os.freemem()<7e8){console.log('memory watchdog: stopping');try{b.close();}catch{}process.exit(2);}},1000);
if(!await b.open('http://folder/?q=low&t=11&still=1'+(process.env.Q||'')))throw new Error('page did not load '+b.errors.join('|'));
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;${js}})().then(x=>JSON.stringify(x??null))`));
await J(`const R=g.renderer,old=R.renderBufferDirect;window.__log=null;R.renderBufferDirect=function(cam,scene,geo,mat,o,grp){if(window.__log){const c=[];for(let p=o;p&&p!==g.scene;p=p.parent)c.unshift((p.name||p.type)+(p.isInstancedMesh?'*'+p.count:''));window.__log.push([scene===null||mat.isMeshDepthMaterial?'shadow':scene===g.scene?(cam===g.camera?'main':'cam2:'+(cam.name||cam.type)):'fx',c.slice(...(${process.env.TAIL?1:0}?[-3]:[0,${+process.env.DEPTH||2}])).join(' > ').replace(/[\\d.]{4,}/g,'#'),(mat.name||mat.type),(geo.index?geo.index.count:geo.attributes.position?geo.attributes.position.count:0)/3*(o.isInstancedMesh?o.count:1)|0]);}return old.apply(this,arguments);};`);
const want=process.argv.slice(2);const areas=want.length?want:await J(`return Object.keys(g.AREAS)`);
for(const a of areas){
  const r=await J(`const t0=performance.now(),e=(g.AREAS['${a}']||{}).entry;if(!e){/* a Places menu id: TRAVEL */g.pause(false);if('${a}'==='office')g.act('tower');else g.travel('${a}');for(let i=0;i<80;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}g.pause(true);}else if(g.goArea){g.pause(false);await Promise.race([g.goArea({mode:'city',x:e.x,z:e.z,yaw:e.yaw,label:'x'}),new Promise(r=>setTimeout(r,15000))]);g.pause(true);}for(let i=0;i<24;i++){g.step(.1);if(i%6===0)await new Promise(r=>setTimeout(r,200));}for(let i=0;i<8;i++){g.render(.3,true);await new Promise(r=>setTimeout(r,350));}const t1=performance.now();
    let best=null;for(let k=0;k<4;k++){g.cam.yaw=k*Math.PI/2;g.snapCam();window.__log=[];g.render(.016,true);const l=window.__log;window.__log=null;if(!best||l.length>best.l.length)best={k,l};}
    const by={},mats={};for(const [p,n,m,t] of best.l){const x=by[p+' | '+n]||(by[p+' | '+n]=[0,0]);x[0]++;x[1]+=t;}
    return {merge:g.merge&&g.merge().stats(),ms:(performance.now()-t1)|0,go:(t1-t0)|0,k:best.k,n:best.l.length,by:Object.entries(by).sort((a,b)=>${process.env.BY==="tris"?"b[1][1]-a[1][1]":"b[1][0]-a[1][0]"}).slice(0,${+process.env.TOP||28})}`).catch(e=>({err:e.message}));
  if(process.env.SHOT){await J(`document.querySelectorAll('body>*:not(canvas)').forEach(e=>{if(!e.querySelector('canvas'))e.style.visibility='hidden'});g.cam.yaw=${+process.env.YAW||0};g.snapCam();g.render(.016,true);g.render(.016,true)`);await b.shot(`out/draws-${process.env.SHOT}-${a}.png`);}
  console.log('\n== '+a,r.err||`${JSON.stringify(r.merge)} go ${r.go} ms, 4 pictures ${r.ms} ms, heading ${r.k}: ${r.n} draws`);for(const [n,[c,t]] of r.by||[])console.log(String(c).padStart(4),String(t).padStart(8),n.slice(0,130));
}
if(process.env.ASK)console.log(await J(process.env.ASK));console.log('errors',b.errors.slice(0,3).join(' | ')||'none');clearInterval(dog);b.close();process.exit(0);
