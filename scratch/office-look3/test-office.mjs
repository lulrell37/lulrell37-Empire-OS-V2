// node test-office.mjs : the merged office (look test 2's office on look test 4's city). Exit 1 on any failure.
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:640,h:360});const E=b.ev;
ok(await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&t=11'),'page loads');
await E('window.__game.pause(true);1');
const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game,o=g.office;${js}})())`));
// ---- the office is look test 2's: nine rooms with their own names + roles, every model loaded
const rooms=await J(`return o.rooms.map(r=>[r.pid,r.n,r.s])`);
const want=[['haven','H.A.V.E.N.','wellness'],['jarvis','J.A.R.V.I.S.','engineering · COO'],['ara','A.R.A.','executive assistant'],['selene','S.E.L.E.N.E.','Marketing'],['stephanie','S.T.E.P.H.A.N.I.E.','teacher'],['atlas','A.T.L.A.S.','wealth strategy'],['rogue','R.O.G.U.E.','video editing'],['aisha','A.I.S.H.A.','legal counsel'],['talon','T.A.L.O.N.','trading desk']];
ok(JSON.stringify(rooms)===JSON.stringify(want),'nine offices, label wording unchanged from look test 2');
ok((await J('return o.missing')).length===0,'every model, texture and prop of that office loaded (none missing)');
ok(!(await J('return o.rooms.some(r=>r.id==="lobby")')),"the old look-test-4 office (lobby + 5/5 rooms) is gone");
// ---- labels: name sign over each door AND the plaque beside it are filled with the persona's real app colour
const src=fs.readFileSync('../../src/personas/personas.js','utf8');
for(const id of ['ara','atlas','talon','aisha','haven','rogue','stephanie','selene']){
  const m=src.match(new RegExp(`${id}:\\{id:'${id}'[^]*?color:'(#[0-9A-Fa-f]{6})'`));const hex=m[1].toLowerCase();
  const px=await J(`const px=k=>{const c=o[k].find(s=>s.id==='${id}').mesh.material.map.image,d=c.getContext('2d').getImageData(20,20,1,1).data;return '#'+[...d].slice(0,3).map(v=>v.toString(16).padStart(2,'0')).join('');};return [px('signs'),px('plaques')]`);
  ok(px[0]===hex&&px[1]===hex,`${id}: sign ${px[0]} + plaque ${px[1]} = app colour ${hex}`);}
// ---- chairs face their own desk (front is -z on the desk chair), lounge chairs face the middle of their room
const ch=await J(`const out=[];for(const r of o.rooms){const rg=o.roomGroups[r.id].rg,c=rg.userData.chair;rg.updateMatrixWorld(true);c.updateWorldMatrix(true,false);
 const f=new g.camera.position.constructor(0,0,-1).transformDirection(c.matrixWorld),cp=new g.camera.position.constructor().setFromMatrixPosition(c.matrixWorld),dk=rg.localToWorld(new g.camera.position.constructor(rg.userData.desk[0],0,rg.userData.desk[1]));
 const dx=dk.x-cp.x,dz=dk.z-cp.z,L=Math.hypot(dx,dz);out.push([r.pid,+((f.x*dx+f.z*dz)/L).toFixed(3)]);}return out`);
for(const [id,d] of ch)ok(d>.97,`${id}: desk chair faces its desk (alignment ${d})`);
const rel=await J(`const out=[];for(const r of o.rooms){const rg=o.roomGroups[r.id].rg;rg.traverse(c=>{if(c.userData&&c.userData.key==='relax'){c.updateWorldMatrix(true,false);const V=g.camera.position.constructor,f=new V(0,0,-1).transformDirection(c.matrixWorld),cp=new V().setFromMatrixPosition(c.matrixWorld),ct=new V().setFromMatrixPosition(rg.matrixWorld);const dx=ct.x-cp.x,dz=ct.z-cp.z,L=Math.hypot(dx,dz);out.push([r.pid,+((f.x*dx+f.z*dz)/L).toFixed(3)]);}});}return out`);
ok(rel.length>=2&&rel.every(([,d])=>d>.95),`lounge chairs turn to face the middle of their room (${rel.map(r=>r.join(':')).join(' ')})`);
// the persona sits on it, looking at the desk
const sy=await J(`return o.rooms.map(r=>{const s=o.seats[r.pid],rg=o.roomGroups[r.id].rg,d=rg.localToWorld(new g.camera.position.constructor(rg.userData.desk[0],0,rg.userData.desk[1]));const dx=d.x-s.x,dz=d.z-s.z,L=Math.hypot(dx,dz);return [r.pid,+((Math.sin(s.yaw)*dx+Math.cos(s.yaw)*dz)/L).toFixed(3)]})`);
for(const [id,d] of sy)ok(d>.97,`${id}: sits facing the desk (${d})`);
// ---- elevator
const el=await J(`return {e:o.elev,ax:o.doors.axis,hasDoors:!!o.doors.l&&!!o.doors.r,y:o.doors.l.getWorldPosition(new g.camera.position.constructor()).y}`);
ok(el.e&&el.hasDoors&&Math.abs(el.y-71.85)<.2,'an elevator with two sliding doors stands in the office, at floor level of the office');
ok(await J(`return !!o.nav.path(o.elev.go[0],o.elev.go[1],o.seats.ara.x,o.seats.ara.z)`),'from the elevator you can walk to A.R.A.\'s desk');
const reach=await J(`const bad=[];const from=o.elev.go;for(const id of g.ORDER){const s=o.seats[id];const p=o.nav.path(from[0],from[1],s.x,s.z);if(!p)bad.push('seat '+id);else{const e=p[p.length-1];if(Math.hypot(e[0]-s.x,e[1]-s.z)>.7)bad.push('seat '+id+' ends '+Math.hypot(e[0]-s.x,e[1]-s.z).toFixed(1)+' m short');}}
 for(const k of ['coffee','lounge','gaze','gaze2','stretch']){const s=o.spots[k],p=o.nav.path(from[0],from[1],s.x,s.z);if(!p)bad.push(k);else{const e=p[p.length-1];if(Math.hypot(e[0]-s.x,e[1]-s.z)>.9)bad.push(k+' ends '+Math.hypot(e[0]-s.x,e[1]-s.z).toFixed(1)+' m short');}}
 const b2=o.boardPos;const p=o.nav.path(from[0],from[1],b2.go[0],b2.go[1]);if(!p)bad.push('board');return bad`);
ok(reach.length===0,'elevator -> every desk, every break spot and the board are reachable by walking '+reach.join(', '));
// every persona walks back to the desk from every break spot
const round=await J(`const bad=[];for(const id of g.ORDER){for(const k of ['coffee','lounge','gaze','gaze2','stretch']){const s=o.seats[id],sp=o.spots[k];if(!o.nav.path(sp.x,sp.z,s.x,s.z))bad.push(id+'<-'+k);}}return bad`);
ok(round.length===0,'every persona can walk from every break spot back to their desk '+round.join(', '));
// ---- people sit, take breaks, come back (real stepping)
await E(`(()=>{const g=window.__game;g.sendBreak(g.AI.talon,'coffee');g.sendBreak(g.AI.ara,'lounge');for(let i=0;i<300;i++)g.step(.05);})()`);
const br=await J(`const a=g.AI.talon,l=g.AI.ara;return {j:[a.state,a.spot,+Math.hypot(a.x-o.spots.coffee.x,a.z-o.spots.coffee.z).toFixed(2)],l:[l.state,l.sit,+Math.hypot(l.x-o.spots.lounge.x,l.z-o.spots.lounge.z).toFixed(2)]}`);
ok(br.j[0]==='break'&&br.j[2]<1,'J.A.R.V.I.S. walks across the new floor to the coffee bar '+JSON.stringify(br.j));ok(br.l[0]==='break'&&br.l[1]&&br.l[2]<1,'A.R.A. sits on the lounge sofa '+JSON.stringify(br.l));
await E(`(()=>{const g=window.__game;g.sendDesk(g.AI.talon);g.sendDesk(g.AI.ara);for(let i=0;i<700;i++)g.step(.05);})()`);
const back=await J(`return ['talon','ara'].map(i=>{const a=g.AI[i],s=o.seats[i];return [a.state,+Math.hypot(a.x-s.x,a.z-s.z).toFixed(2),+Math.abs(Math.atan2(Math.sin(a.yaw-s.yaw),Math.cos(a.yaw-s.yaw))).toFixed(2)]})`);
ok(back.every(x=>x[0]==='work'&&x[1]<.3&&x[2]<.2),'they come back, sit and face the desk '+JSON.stringify(back));
// ---- doors slide open when you stand at the elevator
await E(`(()=>{const g=window.__game;g.setMode('office');g.P.x=g.office.elev.go[0];g.P.z=g.office.elev.go[1];for(let i=0;i<60;i++)g.step(.05);})()`);
ok(await J(`return Math.abs(o.doors.l.position.z-o.doors.lx)>.5`),'the elevator doors slide open when you walk up');
// ---- renders
fs.mkdirSync('out',{recursive:true});await b.shot('out/o-elevator.png');
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2).join(' | '));
b.close();console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');process.exit(fails?1:0);

// J.A.R.V.I.S. is no longer a person on the floor (owner, 2026-12-17): no body, his room stays as the machine room
