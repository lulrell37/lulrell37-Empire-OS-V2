// node cpu.mjs : where the work that isn't drawing goes, per picture, downtown with the full number of cars. NC=200 etc. Under a minute.
import {launch,pageUrl} from './lib.mjs';const b=await launch({w:160,h:90,port:9475});
if(!await b.open(pageUrl()+'?q=low&t=11'+(process.env.Q||'')))throw new Error(b.errors.join('|'));
await b.ev(`window.__game.pause(true)`);await b.send('Profiler.enable');await b.send('Profiler.setSamplingInterval',{interval:500});
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;${js}})().then(x=>JSON.stringify(x??null))`));
console.log(JSON.stringify(await J(`g.cars.sim&&(g.cars.sim.max=${+process.env.NC||200});for(let i=0;i<40;i++){g.step(.03);g.render(.03);}const a=[],c=[];for(let i=0;i<60;i++){const t=performance.now();g.step(.03);const u=performance.now();g.render(.03);const v=performance.now();a.push(u-t);c.push(v-u);}const m=x=>x.sort((p,q)=>p-q);return {cars:g.cars.cars.length,step:m(a)[30].toFixed(1),stepWorst:a[58].toFixed(1),render:m(c)[30].toFixed(1),calls:g.renderer.info.render.calls}`)));
await b.send('Profiler.start');await J(`for(let i=0;i<80;i++){g.step(.03);g.render(.03);}`);const p=(await b.send('Profiler.stop')).result.profile;
const self={},byId=new Map(p.nodes.map(n=>[n.id,n]));p.samples.forEach((s,i)=>{const n=byId.get(s),k=n.callFrame.functionName+':'+n.callFrame.lineNumber+':'+n.callFrame.columnNumber;self[k]=(self[k]||0)+p.timeDeltas[i]/1000/80;});
for(const [k,v] of Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,22))console.log(v.toFixed(2).padStart(7)+' ms',k);b.close();process.exit(0);
