import {launch,pageUrl} from './lib.mjs';
const O=process.argv[2];const b=await launch({w:900,h:506,port:9487});
console.log('open',await b.open(pageUrl()+'?q=low&stream=1&t=12&still=1'),b.errors.slice(0,2));
const A=js=>b.ev(`(async()=>{const g=window.__game;${js}})()`),W=`const w=async n=>{for(let i=0;i<n;i++){g.step(.1);await new Promise(r=>setTimeout(r,40));}};`;
await b.ev('window.__game.pause(true);document.getElementById("hClose").click();1');
const places={office:`g.setMode('office');g.P.x=g.office.elev.go[0];g.P.z=g.office.elev.go[1];`,pent:`g.enterHome('tarell');`};
for(const [n,go] of Object.entries(places)){
  await A(W+go+`await w(60);for(let i=0;i<200&&!(g.indoor&&g.indoor.hidden);i++)await new Promise(r=>setTimeout(r,50));await w(10);return 1`);
  for(const [v,c] of Object.entries(n==='office'?{wide:[36,.9,0],wc:[14,.8,.5]}:{wide:[30,.85,0]})){
    await A(W+`g.cam.dist=${c[0]};g.cam.pitch=${c[1]};g.cam.yaw=${c[2]};${v==='wc'?'g.P.x=16;g.P.z=-20;g.P.path=null;':''}await w(15);g.render(.016,true);return 1`);
    await b.shot(`${O}-${n}-${v}.png`);}
}
console.log(await b.ev(`JSON.stringify({hidden:!!(window.__game.indoor||{}).hidden,mode:window.__game.P.mode})`));
b.close();process.exit(0);
