// node lots.mjs : every building downtown as it stands, for choosing where a new place can go (x, z, width, depth, turn, height, which way its front looks)
process.env.TEXMAX??='256';import {launch,pageUrl} from './lib.mjs';const b=await launch({w:480,h:270,port:9597});
try{await b.open(pageUrl()+'?q=low&capture=1&stream=1&people=0');const r=JSON.parse(await b.ev(`JSON.stringify(window.__game.world.lots.filter(l=>l.obb&&Math.abs(l.obb.cx)<190&&l.obb.cz>-200&&l.obb.cz<80).map(l=>[l.obb.cx,l.obb.cz,l.obb.w,l.obb.d,l.obb.yaw,l.h].map(v=>+(+v).toFixed(2))))`));
 r.sort((a,q)=>q[2]*q[3]-a[2]*a[3]);for(const l of r)console.log(l.join(' '));console.log(r.length);}catch(e){console.log('FAIL',String(e).slice(0,300));}finally{b.close();}process.exit(0);
