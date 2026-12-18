// node seat-probe.mjs : where every rigged person's hips and thighs land against the chair they sit in (metres, in the chair's own frame)
import {launch} from './lib.mjs';
const b=await launch({w:640,h:360});const E=b.ev;
if(!await b.open('http://folder/?capture=1&still=1&t=11'))throw new Error('page did not load');
await E("(()=>{const g=window.__game;g.setMode('office');for(let i=0;i<120;i++)g.step(.05);g.pause(true);})()");
console.log(await E(`(()=>{const g=window.__game,o=g.office,V=g.camera.position.constructor,out=[];
 for(const r of o.rooms){const f=o.figs[r.pid];if(!f)continue;const a=g.AI[r.pid],rg=o.roomGroups[r.id].rg,ch=rg.userData.chair,b=f.userData.rigged;ch.updateWorldMatrix(true,true);
  const A=new V(),B=new V(),C=new V(),cs=Math.cos(a.yaw),sn=Math.sin(a.yaw),tri=[];const loc=v=>{const x=v.x-a.x,z=v.z-a.z;return [x*cs-z*sn,v.y-70.3,x*sn+z*cs];};
  ch.traverse(m=>{if(!m.isMesh||!m.visible)return;const g0=m.geometry,p=g0.attributes.position,ix=g0.index,n=ix?ix.count:p.count;for(let i=0;i<n;i+=3){const q=[0,1,2].map(k=>loc(new V().fromBufferAttribute(p,ix?ix.getX(i+k):i+k).applyMatrix4(m.matrixWorld)));tri.push(q);}});
  const top=(x,z,max)=>{let best=-9;for(const [p,q,r] of tri){const d=(q[2]-r[2])*(p[0]-r[0])+(r[0]-q[0])*(p[2]-r[2]);if(Math.abs(d)<1e-12)continue;const u=((q[2]-r[2])*(x-r[0])+(r[0]-q[0])*(z-r[2]))/d,v=((r[2]-p[2])*(x-r[0])+(p[0]-r[0])*(z-r[2]))/d;if(u<0||v<0||u+v>1)continue;const y=u*p[1]+v*q[1]+(1-u-v)*r[1];if(y<max&&y>best)best=y;}return +best.toFixed(2);};
  const seat={};for(let z=-.5;z<=.5;z+=.1)seat[z.toFixed(1)]=top(.03,z,2);const back=[];
  let bones=null;if(b&&b.active){const L=n=>{const q=b.active.root.getObjectByName(n);const v=q.getWorldPosition(new V()).sub(new V(a.x,70.3,a.z));const c=Math.cos(a.yaw),s=Math.sin(a.yaw);return [v.x*c-v.z*s,v.y,v.x*s+v.z*c].map(t=>+t.toFixed(2));};bones={pelvis:L('pelvis'),thigh:L('thigh_l'),knee:L('calf_l'),foot:L('foot_l'),ball:L('ball_l'),phase:b.state.phase};}
  out.push(r.pid+' seatTop(z:y) '+JSON.stringify(seat)+' backZ '+(back.length?Math.min(...back).toFixed(2)+'..'+Math.max(...back).toFixed(2):'-')+' '+JSON.stringify(bones));}
 return out.join('\\n');})()`));b.close();process.exit(0);
