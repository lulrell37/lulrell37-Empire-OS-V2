// node test-traffic-even.mjs : the traffic thinks 22 times a second and is drawn moving evenly in between (people.js drive), no browser.
import fs from 'fs';const src=fs.readFileSync('src/people.js','utf8'),i=src.indexOf('  drive(dt){'),e=src.indexOf('  update(dt){if(!this.paused)',i);
const SIM_DT=+/SIM_DT=([\d.]+)/.exec(src)[1],drive=new Function('SIM_DT','return function '+src.slice(i,e).trim())(SIM_DT);let bad=0;const ok=(n,c,x='')=>{console.log((c?'ok   ':'FAIL ')+n,x);if(!c)bad++;};
for(const fps of [120,60,40,30,20]){let steps=0;const S={cars:[{s:0,x:0,z:0,yaw:3.1}],step(dt){steps++;for(const c of this.cars){c.s+=10*dt;c.x=c.s;c.yaw=((3.1+c.s*.02+Math.PI)%(2*Math.PI))-Math.PI;}}},T={sim:S};const D=[],Y=[];let px=0,py=3.1;
 for(let k=0;k<fps*4;k++){drive.call(T,1/fps);const c=S.cars[0];if(k>fps){D.push((c.x-px)*fps);Y.push(Math.abs(Math.atan2(Math.sin(c.yaw-py),Math.cos(c.yaw-py))));}px=c.x;py=c.yaw;}
 ok(`${fps} pictures a second: 10 m/s all the way, no jerks`,Math.min(...D)>9.4&&Math.max(...D)<10.6&&Math.max(...Y)<.02*10/fps*1.2,`${Math.min(...D).toFixed(2)}..${Math.max(...D).toFixed(2)}, ${steps/4} steps a second, at ${S.cars[0].x.toFixed(1)} of 40 m`);}
{const S={cars:[{s:0,x:0,z:0,yaw:0}],step(dt){for(const c of this.cars)if(!c.hit){c.s+=10*dt;c.x=c.s;}}},T={sim:S};for(let k=0;k<30;k++)drive.call(T,1/60);const c=S.cars[0];c.hit=true;c.x=77;c.z=5;for(let k=0;k<30;k++)drive.call(T,1/60);ok('a car somebody knocked away stays there',c.x===77&&c.z===5);
 S.cars.push({s:500,x:500,z:0,yaw:0});for(let k=0;k<9;k++)drive.call(T,1/60);ok('a new car starts where it is put, not sliding in from elsewhere',S.cars[1].x>=500);}
console.log(bad?bad+' FAILED':'all ok');process.exit(bad?1:0);
