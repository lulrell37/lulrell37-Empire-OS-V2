// node test-facades.mjs: the downtown facade kit (facadeKit.js, tools/city/facade_kit.py). ?q=low, 640x360, memory guard (lib.mjs).
// Checks: every near downtown building has a kit job; the kit loads; buildings near the camera are dressed (instances drawn) and far
// ones are not; walking away drops them; all four styles are used; no page errors. SHOTS=1 saves street-level pictures of a few.
import {launch,pageUrl} from './lib.mjs';import fs from 'fs';
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})())})()`));
let r=await J(`const K=g.world.facadeKit;await K.ready;for(let i=0;i<6;i++)g.step(.1);const st={};for(const j of K.jobs)st[j.style]=(st[j.style]||0)+1;return {...K.stats(),styles:st,lots:g.world.cityLots.length}`);
console.log('  kit',JSON.stringify(r));
ok(r.jobs>=r.lots,`every downtown building has a kit job (${r.jobs} jobs, ${r.lots} lots)`);ok(Object.keys(r.styles).length===4,'all four styles used '+JSON.stringify(r.styles));
ok(r.built>0&&r.inst>0,`buildings near the camera are dressed (${r.built} buildings, ${r.inst} pieces)`);ok(r.built<r.jobs,'far buildings are not dressed');
{const v=await J(`return g.world.facadeKit.variety()`);console.log('  designs',JSON.stringify(v));
  const want=['deco_awning','deco_balcony','deco_port','brick_awning','brick_arch','modern_balcony'];const miss=want.filter(k=>!v[k]);
  ok(!miss.length,'every new design is used somewhere downtown'+(miss.length?': missing '+miss.join(', '):''));
  ok(['deco_bay','brick_bay','modern_bay'].every(k=>v[k]),'the plain bays are still used too');}
r=await J(`const K=g.world.facadeKit;K.update(5000,5000);const a=K.stats();K.update(g.P.x,g.P.z);return {away:a.built,back:K.stats().built}`);
ok(r.away===0&&r.back>0,`moving away drops them, coming back dresses them again (${r.away} / ${r.back})`);
if(process.env.SHOTS){fs.mkdirSync('out/city',{recursive:true});
  const picks=await J(`const K=g.world.facadeKit,o=[];for(const s of ['deco','brick','modern','glass']){const j=K.jobs.find(j=>j.style===s&&j.tiers[0][4]<40&&Math.abs(j.tiers[0][2]-j.tiers[0][0])>12);if(j){const t=j.tiers[0],f=j.xf((t[0]+t[2])/2,t[3]+9);o.push({s,x:f[0],z:f[1],cx:j.cx,cz:j.cz});}}return o`);
  for(const p of picks){await J(`g.P.x=(${p.x});g.P.z=(${p.z});g.cam.dist=16;g.cam.pitch=.18;g.cam.yaw=Math.atan2((${p.x})-(${p.cx}),(${p.z})-(${p.cz}));g.world.facadeKit.update(${p.x},${p.z});for(let i=0;i<4;i++)g.step(.05);g.render(.016,true);return 1`);
    await new Promise(r=>setTimeout(r,1500));await J('g.render(.016,true);return 1');await b.shot(`out/city/street-${p.s}.png`);}}
ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));
console.log(fail?'FAILED '+fail:'ALL PASS');b.close();process.exit(fail?1:0);
