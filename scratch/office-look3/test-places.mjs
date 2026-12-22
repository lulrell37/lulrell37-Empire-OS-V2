// node test-places.mjs : the new places (Wayne Manor + Batcave, Latveria, Abraham's chapel, the mansion + underground lab) and the redone city buildings.
import {launch} from './lib.mjs';import path from 'path';import fs from 'fs';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
fs.mkdirSync('out',{recursive:true});
const b=await launch({w:1100,h:620,port:9471});const E=b.ev;
ok(await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=10&still=1'),'page loads, no errors');
await E('window.__game.pause(true);1');
const J=async js=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${js}})())`));
const adv=(n,dt=.1)=>E(`(()=>{for(let i=0;i<${n};i++)window.__game.step(${dt});})()`);
// ---- 1 who lives where: Abraham, Batman and Doom are NOT in the office
const off=await J(`return {order:g.ORDER,figs:Object.keys(g.office.figs),seats:Object.keys(g.office.seats),ai:Object.keys(g.AI),pp:g.PLACE_PERSONAS}`);
for(const id of ['abraham','batman','doom']){ok(!off.order.includes(id)&&!off.figs.includes(id)&&!off.seats.includes(id)&&!off.ai.includes(id),`${id} is not in the office (order, figures, seats, AI)`);}
ok(off.order.length===8&&off.figs.length===8&&!off.figs.includes('jarvis'),'the office holds exactly the eight (J.A.R.V.I.S. has no body)');
const A=await J(`return g.places.actors.map(a=>({id:a.id,persona:a.persona,place:a.place,mode:a.mode,x:a.x,z:a.z,color:a.color,name:a.name,vis:a.group.visible}))`);
const at=(id)=>A.find(a=>a.id===id);
ok(at('abraham').place==='chapel'&&at('batman').place==='wayne'&&at('batman_cave').place==='cave'&&at('doom').place==='latveria','Abraham at the chapel, Batman at Wayne Manor and in the Batcave, Doom in Latveria');
ok(at('stephanie_home').place==='mansion'&&at('malaysia').place==='mansion'&&at('stephanie_lab').place==='lab','Stephanie and Malaysia in the mansion, Stephanie in her lab outfit in the lab');
for(const id of ['spock','alien','clone_blue','clone_green'])ok(at(id)&&at(id).place==='lab','lab staff: '+id);
// colours straight from the app's persona file
const src=fs.readFileSync('../../src/personas/personas.js','utf8');for(const [id,aid] of [['abraham','abraham'],['batman','batman'],['doom','doom']]){const m=src.match(new RegExp(`${id}:\\{id:'${id}'[^]*?color:'(#[0-9A-Fa-f]{6})'`));ok(m&&m[1].toLowerCase()===at(aid).color.toLowerCase(),`${id} colour ${at(aid).color} = app ${m&&m[1]}`);}
// ---- 2 every ground-level place can be walked to from the plaza, and its person reached
for(const [pid,actor] of [['chapel','abraham'],['wayne','batman'],['mansion','stephanie_home'],['latveria','doom']]){
  const r=await J(`const p=g.places.places['${pid}'],a=g.places.byId('${actor}'),n=g.world.nav;const d=p.doorstep,en=g.AREAS[g.areaAt(d.x,d.z)].entry;return {doorOpen:n.at(d.x,d.z),toDoor:!!n.path(en.x,en.z,d.x,d.z),inOpen:n.at(p.inside.x,p.inside.z),toInside:!!n.path(d.x,d.z,p.inside.x,p.inside.z),actorOpen:n.at(a.x,a.z)||[[1.5,0],[-1.5,0],[0,1.5],[0,-1.5],[0,2.5],[2.5,0],[-2.5,0],[0,-2.5]].some(([dx,dz])=>n.at(a.x+dx,a.z+dz)&&!!n.path(d.x,d.z,a.x+dx,a.z+dz)),toActor:!!n.path(d.x,d.z,a.x,a.z)||[[1.5,0],[-1.5,0],[0,1.5],[0,-1.5],[0,2.5],[2.5,0],[-2.5,0],[0,-2.5]].some(([dx,dz])=>n.at(a.x+dx,a.z+dz)&&!!n.path(d.x,d.z,a.x+dx,a.z+dz))}`);
  ok(r.doorOpen&&r.toDoor,`${pid}: doorstep is open ground and there is a walking route from its area's entrance`);ok(r.inOpen&&r.toInside,`${pid}: you can walk in through the door to the inside`);ok(r.actorOpen&&r.toActor,`${pid}: ${actor} can be walked up to (on open floor or right next to them)`);}
// real walk: from the plaza to Wayne Manor's door, with the game stepping, takes a sensible time
await J(`g.P.x=2260;g.P.z=-148;g.P.path=null;g.snapCam();return 1`);   // Gotham Heights' entrance (2026-12-22)
const walked=await J(`const d=g.places.places.wayne.doorstep;g.walkTo(d.x,d.z);let t=0;for(let i=0;i<3000&&g.P.path;i++){g.step(.1);t+=.1}return {t,x:g.P.x,z:g.P.z,left:!!g.P.path}`);
ok(!walked.left&&Math.hypot(walked.x-2260,walked.z+152)<2,`actually walks from the Gotham Heights entrance to Wayne Manor's front door (${walked.t.toFixed(0)} s)`);
// ---- 3 Latveria is set apart from the city, and is a real town + castle
const lat=await J(`const e=g.AREAS.latveria.entry,D=g.places.places.latveria;return {far:-e.z-200,door:[D.inside.x,D.inside.z],zone:g.places.zone('city',D.inside.x,D.inside.z)}`);
ok(lat.far>1500&&lat.zone==='keep',`Latveria is its own country, ${lat.far} m north of the city's edge, beyond the range (${JSON.stringify(lat)})`);
const latMesh=await J(`let tris=0;g.places.gCity.traverse(o=>{if(o.isMesh&&o.geometry.index)tris+=o.geometry.index.count/3});return {tris}`);ok(latMesh.tris>3000,`the new places are built, not empty (${latMesh.tris|0} triangles at ground level)`);
// ---- 4 inside a building the roof lifts so you can see in; outside it comes back
await J(`g.P.x=2260;g.P.z=-162;g.P.path=null;g.snapCam();for(let i=0;i<3;i++)g.step(.1);return 1`);
if(await J(`return !!g.places.roofs.roof_wayne`)){ // Wayne Manor is an estate now (estates.js, its own building and roof)
ok(!(await J(`return g.places.roofs.roof_wayne.visible`)),'inside Wayne Manor its roof lifts away');
await J(`g.P.x=2260;g.P.z=-116;g.P.path=null;for(let i=0;i<3;i++)g.step(.1);return 1`);ok(await J(`return g.places.roofs.roof_wayne.visible`),'back outside, the roof is back');}else console.log('SKIP the old Wayne Manor roof check: the manor is an estate model now');
// ---- 5 Wayne Manor -> clock -> Batcave: walk to the clock and use it, then Batman is there, and back up
await J(`const p=g.places.places.wayne;g.P.x=p.inside.x;g.P.z=p.inside.z;g.P.path=null;g.snapCam();return 1`);
const clock=await J(`const it=g.interactables().find(i=>i.k==='clock');return {it,reach:!!g.world.nav.path(g.P.x,g.P.z,it.go[0],it.go[1]),open:g.world.nav.at(it.go[0],it.go[1])}`);ok(clock.it&&clock.reach&&clock.open,'the grandfather clock can be walked to inside the manor');
await J(`const it=g.interactables().find(i=>i.k==='clock');g.walkTo(it.go[0],it.go[1],()=>g.act('clock'));return 1`);
for(let i=0;i<40&&(await E('window.__game.P.mode!=="cave"'));i++)await adv(5);
ok((await E('window.__game.P.mode'))==='cave','using the clock takes him down to the Batcave');await adv(10);
const cv=await J(`const c=g.places.places.cave,n=g.places.navFor('cave'),a=g.places.byId('batman_cave');return {ground:g.world.ground.visible,floor:g.P.y,pad:!!n.path(g.P.x,g.P.z,c.pad.x,c.pad.z),open:n.at(a.x,a.z),toBat:!!n.path(g.P.x,g.P.z,a.x,a.z),vis:a.group.visible,cells:n.walk.reduce((s,v)=>s+v,0)*4,w:n.w*2,h:n.h*2}`);
ok(!cv.ground&&cv.floor===-60,'underground: the ground is hidden and the floor is 60 m down');ok(cv.open&&cv.toBat&&cv.vis,'Batman stands at the batcomputer and can be walked up to');ok(cv.cells>1500,`the Batcave is a big walkable cavern (${cv.cells|0} m² open of ${cv.w*cv.h})`);
await J(`const it=g.interactables().find(i=>i.k==='caveup');g.walkTo(it.go[0],it.go[1],()=>g.act('caveup'));return 1`);
for(let i=0;i<40&&(await E('window.__game.P.mode!=="city"'));i++)await adv(5);
ok((await E('window.__game.P.mode'))==='city'&&(await E('window.__game.world.ground.visible')),'the glowing pad takes him back up to the manor and the ground returns');
// ---- 6 Mansion -> hatch -> BIG lab under it
await J(`g.travel('mansion');return 1`);for(let i=0;i<30&&(await E('window.__game.busy'));i++)await adv(3);await adv(10);   // Wayne Manor is in Gotham Heights now: a loading screen to Empire Hills
await J(`const p=g.places.places.mansion;g.P.x=p.inside.x;g.P.z=p.inside.z;g.P.path=null;g.snapCam();return 1`);
const hatch=await J(`const it=g.interactables().find(i=>i.k==='hatch');return {reach:!!g.world.nav.path(g.P.x,g.P.z,it.go[0],it.go[1]),open:g.world.nav.at(it.go[0],it.go[1]),it}`);ok(hatch.reach&&hatch.open,'the hatch down to the lab can be walked to inside the mansion');
await J(`const it=g.interactables().find(i=>i.k==='hatch');g.walkTo(it.go[0],it.go[1],()=>g.act('hatch'));return 1`);
for(let i=0;i<40&&(await E('window.__game.P.mode!=="lab"'));i++)await adv(5);
ok((await E('window.__game.P.mode'))==='lab','the hatch takes him down into the lab');await adv(10);
const lab=await J(`const l=g.places.places.lab,n=g.places.navFor('lab');const M={X0:401-1417,X1:453-1417,Z0:19-760,Z1:55-760};   /* Empire Hills moved north-west */const ids=['spock','alien','clone_blue','clone_green','stephanie_lab'];const res={};for(const id of ids){const a=g.places.byId(id);res[id]={open:n.at(a.x,a.z),path:!!n.path(g.P.x,g.P.z,a.x,a.z),vis:a.group.visible}}
 let open=0;for(let i=0;i<n.w;i++)for(let j=0;j<n.h;j++)if(n.walk[j*n.w+i])open++;
 return {res,areaOpen:open*n.cell*n.cell,w:n.w*n.cell,h:n.h*n.cell,floor:g.P.y,pad:!!n.path(g.P.x,g.P.z,l.pad.x,l.pad.z),under:M.X0>=n.x0&&M.X1<=n.x0+n.w*n.cell&&M.Z0>=n.z0&&M.Z1<=n.z0+n.h*n.cell,bots:g.places.bots.map(r=>r.name),guards:g.places.guards.length}`);
for(const id in lab.res)ok(lab.res[id].open&&lab.res[id].path&&lab.res[id].vis,`lab: ${id} is on open floor and can be walked up to`);
ok(lab.w>=100&&lab.h>=70&&lab.areaOpen>4000,`the lab is BIG: ${lab.w} x ${lab.h} m with ${lab.areaOpen|0} m² of walkable floor (a full level, not a basement room)`);
ok(lab.under&&lab.floor===-60,'the lab sits directly under the mansion footprint');ok(lab.pad,'the pink pad back up to the mansion is reachable');
ok(lab.bots.length>=4&&lab.bots.includes('PINKY'),'robots in the lab, including a pink one: '+lab.bots.join(', '));
// ---- 7 the look of the lab crew: Spock (real), alien, two clones
const look=await J(`const f=id=>g.places.byId(id).fig;const P=x=>x.userData.P;
 const col=(m)=>'#'+m.material.color.getHexString();const kids=h=>{const o=[];h.traverse(c=>o.push(c));return o};
 const sp=f('spock'),al=f('alien'),cb=f('clone_blue'),cg=f('clone_green');
 const cones=h=>kids(P(h).head).filter(m=>m.isMesh&&m.geometry.type==='ConeGeometry').length;
 return {spockShirt:col(P(sp).torso),spockCones:cones(sp),spockHair:'#'+P(sp).head.children.find(c=>c.geometry&&c.geometry.type==='SphereGeometry'&&c.geometry.parameters.phiLength)?.material.color.getHexString(),alienHead:P(al).head.scale.y,alienSkin:'#'+P(al).head.children[0].material.color.getHexString(),blueTrim:kids(cb).some(m=>m.material&&m.material.color&&m.material.color.getHexString()==='4aa8ff'),greenTrim:kids(cg).some(m=>m.material&&m.material.color&&m.material.color.getHexString()==='4ade80'),pinkBots:g.places.bots.filter(b=>{let p=false;b.m.traverse(c=>{if(c.material&&c.material.color&&c.material.color.getHexString()==='ff6fae')p=true});return p}).length,houseBot:!!g.places.houseBot}`);
ok(look.spockShirt==='#2a62c9','Spock wears the blue science uniform');ok(look.spockCones>=2,'Spock has pointed ears');ok(look.alienHead>1.2&&look.alienSkin==='#7be07b','the alien: big head, green skin');ok(look.blueTrim&&look.greenTrim,'one clone is blue-trimmed, the other green');ok(look.pinkBots>=1&&look.houseBot,'a pink robot in the lab and a pink house robot in the mansion');
// ---- 8 talk to each of them
for(const id of ['spock','alien','clone_blue','stephanie_lab']){await J(`g.closeDialogue&&0;g.talkToActor(g.places.byId('${id}'));return 1`);for(let i=0;i<200&&!(await E('window.__game.dlg'));i++)await adv(2,.1);ok(await E('window.__game.dlg'),`tap ${id}: walks over and the dialogue opens`);await E(`[...document.querySelectorAll('#dlg .opts button')].pop().click();1`);}
await J(`g.render(.05,true);return 1`);await b.shot('out/t-lab.png');
// leave by the pad
await J(`const it=g.interactables().find(i=>i.k==='labup');g.walkTo(it.go[0],it.go[1],()=>g.act('labup'));return 1`);for(let i=0;i<40&&(await E('window.__game.P.mode!=="city"'));i++)await adv(5);
ok((await E('window.__game.P.mode'))==='city','back up from the lab to the mansion');
// ---- 9 fast travel (Places menu) reaches every place; the robots and the lift move
for(const id of ['chapel','wayne','mansion','latveria','cave','lab']){await J(`g.travel('${id}');return 1`);for(let i=0;i<30&&(await E('window.__game.busy'));i++)await adv(3);const m=await J(`return {mode:g.P.mode,x:g.P.x,z:g.P.z,where:document.getElementById('where').textContent}`);ok(m.mode===(id==='cave'?'cave':id==='lab'?'lab':'city'),`Places menu → ${id} (${m.mode}, ${m.where})`);}
for(let i=0;i<40&&(await E('window.__game.busy'));i++)await adv(3);await adv(10,.1);
const mv=await J(`let tot=0;const B=g.places.bots,pr=B.map(r=>[r.x,r.z]);for(let i=0;i<600;i++){g.step(.1);B.forEach((r,k)=>{tot+=Math.hypot(r.x-pr[k][0],r.z-pr[k][1]);pr[k]=[r.x,r.z]})}return tot`);ok(mv>20,`lab robots patrol on their own (${mv.toFixed(0)} m walked between them in a minute)`);
// ---- 10 the redone city buildings
const bld=await J(`const names=[];g.scene.traverse(o=>{if(o.isMesh&&o.name)names.push(o.name)});return {jobs:g.world.kitJobs.length,kit:names.includes('facade-kit')||!!g.scene.getObjectByName('facade-kit'),near:names.filter(n=>n.startsWith('near-')).length}`);
ok(bld.kit&&bld.jobs>=10&&bld.near>=1,`city buildings carry the modelled facades (${bld.jobs} buildings, ${bld.near} near batches)`);
await J(`g.travel('wayne');return 1`);await adv(30);
const cost=await E(`(()=>{const g=window.__game;const t=performance.now();for(let i=0;i<300;i++)g.step(.016);return (performance.now()-t)/300})()`);ok(cost<5,`simulation cost ${cost.toFixed(2)} ms/frame with everything built`);
const info=JSON.parse(await E(`(()=>{window.__game.render(.016,true);const r=window.__game.renderer.info;return JSON.stringify({calls:r.render.calls,tris:r.render.triangles})})()`));console.log('draw calls',info.calls,'triangles',info.tris);ok(info.calls<260,'draw calls stay phone-sized ('+info.calls+')');
ok(b.errors.length===0,'no page errors '+b.errors.slice(0,2).join(' | '));
b.close();console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');process.exit(fails?1:0);
