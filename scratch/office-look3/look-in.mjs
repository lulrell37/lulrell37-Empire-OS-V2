// node look-in.mjs : a picture inside each house, walls cut away
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:560,h:330,port:9491});if(!await b.open(pageUrl()+'?q=low&capture=1&t=12'))throw new Error(b.errors.join('|'));
for(const h of process.argv.slice(2)){const r=await b.ev(`(async()=>{const g=window.__game;g.pause(true);const H=g.homes['${h}'];if(!H)return 'none '+Object.keys(g.homes);g.enterHome('${h}');for(let i=0;i<30;i++){g.step(.1);await new Promise(r=>setTimeout(r,60));}g.cam.dist=11;for(let i=0;i<8;i++){g.step(.1);g.render(.1,true);await new Promise(r=>setTimeout(r,60));}return g.P.mode+' '+g.P.home})()`);console.log(h,r);await b.shot('out/in-'+h+'.jpg');}
console.log(b.errors.slice(0,3).join('|')||'no page errors');b.close();process.exit(0);
