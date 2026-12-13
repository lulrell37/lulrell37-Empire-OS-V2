import {launch} from './lib.mjs';import path from 'path';
const b=await launch({w:900,h:1100});await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11');
console.log(await b.ev(`(async()=>{const g=window.__game;g.pause(true);g.setMode('office');const a=g.AI.ara,f=g.office.figs.ara,r=f.userData.rigged,sp=g.office.spots.stretch;
 a.state='idle';a.wait=1e9;a.sit=false;a.x=sp.x;a.z=sp.z;a.yaw=0;for(let k=0;k<80;k++)g.step(.05);
 const T=g.camera.position.constructor;const out=[];
 r.active.root.traverse(o=>{if(o.isSkinnedMesh){const bb=o.geometry.boundingBox||(o.geometry.computeBoundingBox(),o.geometry.boundingBox);out.push([o.name,bb.min.toArray().map(x=>+x.toFixed(2)),bb.max.toArray().map(x=>+x.toFixed(2)),o.skeleton.bones.length]);}});
 const bones={};r.active.root.traverse(o=>{if(o.isBone&&['pelvis','root','Head','foot_l'].includes(o.name)){const v=new T();o.getWorldPosition(v);bones[o.name]=v.toArray().map(x=>+x.toFixed(2));}});
 return JSON.stringify({key:r.activeKey,sp:[sp.x,sp.z],figpos:f.position.toArray(),bones,out:out.slice(0,3),clip:r.active.curName})})()`));
b.close();process.exit(0)
