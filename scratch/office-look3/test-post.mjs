// node test-post.mjs: the post stack (src/post.js: AO, bloom, MSAA, output) runs without errors and draws. ?q=low with post=1 and
// post=0 in a 640x360 window (lib.mjs memory guard); SHOTS=1 saves out/city/post-on.png / post-off.png from the same spot.
import {launch,pageUrl,availMB} from './lib.mjs';import fs from 'fs';
let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
for(const mode of (process.env.PART?[process.env.PART]:['1','0'])){for(let i=0;i<30&&availMB()<2700;i++)await new Promise(r=>setTimeout(r,1000));/* the last browser gives its memory back first */const W=+process.env.W||(process.env.SHOTS?640:320),b=await launch({w:W,h:W*9/16}); // PART=1 or 0 runs one; small unless pictures are taken
  await b.open(pageUrl()+`?q=low&capture=1&stream=1&t=16&still=1&post=${mode}`);
  const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;return JSON.stringify(await (async()=>{${js}})())})()`));
  const r=await J(`const C=g.cars,c=C.cars.find(c=>c.vis&&c.type==='sedan')||C.cars.find(c=>c.vis);C.paused=true;const x=c.m.elements[12],z=c.m.elements[14];
    g.P.x=x+4;g.P.z=z+4;g.cam.dist=8;g.cam.pitch=.28;g.cam.yaw=Math.atan2(4,4)+.5;C.view(x,z);C.update(0);await C.types[c.type].nearP;C.update(0);
    for(let i=0;i<4;i++)g.step(.02);g.render(.016,true);await new Promise(r=>setTimeout(r,1500));g.render(.016,true);return g.post()`);
  console.log('  post='+mode,JSON.stringify(r));
  if(mode==='1')ok(r.on&&!r.failed&&r.passes.length===4&&r.grade,'post stack on: render, ambient occlusion, bloom, finish (output + Miami grade + sharpening in one) ('+r.passes.length+' passes)');
  else ok(!r.on,'post=0 renders plain');
  if(process.env.SHOTS){fs.mkdirSync('out/city',{recursive:true});await b.shot(`out/city/post-${mode==='1'?'on':'off'}.png`);}
  ok(!b.errors.length,'no page errors'+(b.errors.length?': '+b.errors.slice(0,3).join(' | '):''));b.close();}
console.log(fail?'FAILED '+fail:'ALL PASS');process.exit(fail?1:0);
