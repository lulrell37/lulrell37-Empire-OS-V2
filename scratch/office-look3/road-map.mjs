// top-down picture of the road network (no browser): node road-map.mjs -> out/roads/map.png
import {buildNet} from './src/roads.js';import {makeOcc,reserve,frontage,obbCorners} from './src/lots.js';import fs from 'fs';import {execFileSync} from 'child_process';
const t0=Date.now();const net=buildNet();console.log('built in',Date.now()-t0,'ms; edges',net.edges.length,'nodes',net.nodes.length,'road polys',net.road.length);
const X0=-215,Z0=-215,W=720,H=560,S=2.2;const P=p=>`${((p[0]-X0)*S).toFixed(1)},${((p[1]-Z0)*S).toFixed(1)}`;
let svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${W*S}" height="${H*S}"><rect width="100%" height="100%" fill="#cfd8c2"/>`;
svg+=`<rect x="${(-210-X0)*S}" y="${(77-Z0)*S}" width="${1000*S}" height="${17*S}" fill="#5b8fb0"/>`;
for(const [x0,z0,x1,z1,c] of [[11,-35,39,-17,'#d4a017'],[60,-86,90,-64,'#7a2'],[-40,-38,-10,-12,'#f4a'],[-92,104,-14,146,'#8b6'],[59,127.5,69,138.5,'#a33'],[56.5,162.5,71.5,173.5,'#33a']])svg+=`<rect x="${(x0-X0)*S}" y="${(z0-Z0)*S}" width="${(x1-x0)*S}" height="${(z1-z0)*S}" fill="${c}"/>`;
for(const poly of net.road){let d='';for(const ring of poly)d+='M'+ring.map(P).join('L')+'Z';svg+=`<path d="${d}" fill="#3a3d42" fill-rule="evenodd"/>`;}
{const occ=makeOcc();for(const [a,b,c,d] of [[6,-44,44,-6],[-44,-44,-6,-6],[56,-94,94,-56]])reserve(occ,a,b,c,d);let seed=7;const rand=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
  const rank={blvd:0,ring:1,ave4:2,ave2:3,res:4};const city=net.edges.filter(e=>e.t.style==='city').sort((a,b)=>rank[a.type]-rank[b.type]);
  const lots=frontage(net,occ,city,{box:[-199,-199,199,77],widths:[10,26],depths:[11,20],setback:4.5,gap:1.2,clear:1.2,endGap:0,rand,skip:(e,side)=>e.name==='Bayshore Boulevard'&&side===1});
  lots.push(...frontage(net,occ,city,{box:[-199,-199,199,77],widths:[12,26],depths:[12,24],setback:26,gap:1.5,clear:1.2,endGap:0,rand,skip:(e,side)=>e.name==='Bayshore Boulevard'&&side===1}));
  reserve(occ,-94,102,-12,148);reserve(occ,52,120,76,146);reserve(occ,50,156,78,182);const res=net.edges.filter(e=>e.type==='res');const houses=frontage(net,occ,res,{box:[-199,101,199,319],widths:[11,16],depths:[9,13],setback:6.5,gap:3.5,clear:2,endGap:6,rand});
  console.log('lots',lots.length,'houses',houses.length);
  for(const l of [...lots,...houses])svg+=`<polygon points="${obbCorners(l).map(P).join(' ')}" fill="${houses.includes(l)?'#c9a':'#8a94a8'}" stroke="#223" stroke-width=".6"/>`;}
for(const e of net.edges)svg+=`<polyline points="${e.line.p.map(P).join(' ')}" fill="none" stroke="#e8c34a" stroke-width="1"/>`;
for(const k of net.nodes)svg+=`<circle cx="${(k.c[0]-X0)*S}" cy="${(k.c[1]-Z0)*S}" r="3" fill="${k.kind==='ring'?'#0cf':k.signal?'#f33':'#fff'}"/>`;
for(const b of [[-200,-200,200,100],[-200,100,200,320],[200,-430,300,330],[300,-430,475,330]])svg+=`<rect x="${(b[0]-X0)*S}" y="${(b[1]-Z0)*S}" width="${(b[2]-b[0])*S}" height="${(b[3]-b[1])*S}" fill="none" stroke="#f0f" stroke-dasharray="6 4"/>`;
svg+='</svg>';fs.writeFileSync('out/roads/map.svg',svg);execFileSync('convert',['out/roads/map.svg','out/roads/map.png']);console.log('ok');
