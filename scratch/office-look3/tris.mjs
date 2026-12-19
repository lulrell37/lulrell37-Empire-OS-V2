// node tris.mjs : where the triangles of one downtown picture go, by object (TURN=rad to look another way). Under a minute.
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:160,h:90,port:9478});
try{await b.open(pageUrl()+'?q=low&t=11'+(process.env.SH?'&shadows=1':'')+(process.env.Q||''));
const r=JSON.parse(await b.ev(`(async()=>{const g=window.__game,r=g.renderer,wait=ms=>new Promise(s=>setTimeout(s,ms));g.pause(true);g.cars.sim.max=120;g.cam.yaw=${+process.env.TURN||0};for(let i=0;i<30;i++){g.step(.05);g.render(.05);if(i%5===4)await wait(30);}
const by={},o=r.renderBufferDirect.bind(r);r.info.autoReset=false;r.renderBufferDirect=(cam,sc,geo,mat,obj,grp)=>{const a=r.info.render.triangles,c=r.info.render.calls;o(cam,sc,geo,mat,obj,grp);const dt=r.info.render.triangles-a;let p=obj,n=[];while(p&&p!==g.scene){if(p.name)n.push(p.name.slice(0,34));p=p.parent;}
 const sh=mat.isMeshDepthMaterial?'SHADOW ':'';const k=sh+(n.slice(0,3).join(' < ')||obj.type)+' ['+(mat.name||mat.type)+']';const e=by[k]=by[k]||{t:0,c:0,inst:0};e.t+=dt;e.c+=r.info.render.calls-c;e.inst+=obj.isInstancedMesh?obj.count:obj._multiDrawCount||1;};
r.info.reset();g.step(.03);r.shadowMap.needsUpdate=true;g.render(.03);const L=Object.entries(by);return JSON.stringify({tris:r.info.render.triangles,calls:r.info.render.calls,n:L.length,top:L.sort((a,b)=>b[1].t-a[1].t).slice(0,45)});})()`));
console.log(r.tris,r.calls,r.n);for(const [k,v] of r.top)console.log((v.t/1000).toFixed(0).padStart(6)+'k',String(v.c).padStart(4),String(v.inst).padStart(5),k);}finally{b.close();}process.exit(0);
