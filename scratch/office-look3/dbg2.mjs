import {launch} from './lib.mjs';import path from 'path';
const b=await launch({w:600,h:700});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
console.log(await b.ev(`(async()=>{const g=window.__game;g.pause(true);g.setMode('office');const a=g.AI.ara,f=g.office.figs.ara,r=f.userData.rigged,sp=g.office.spots.stretch;
 const out=[];out.push(['spot',sp.x,sp.z,'seat',a.x,a.z,'y',f.position.y]);
 a.state='idle';a.wait=1e9;a.sit=false;a.x=sp.x;a.z=sp.z;for(let k=0;k<80;k++)g.step(.05);
 out.push([r.state.phase,r.active.curName,f.position.y,f.position.x,f.position.z,f.children.length,r.group.position.y,r.activeKey]);
 const bb=new g.camera.position.constructor();r.active.root.getWorldPosition(bb);out.push(bb.toArray());
 let box=new (g.camera.position.constructor)();return JSON.stringify(out)})()`));
b.close();process.exit(0)
