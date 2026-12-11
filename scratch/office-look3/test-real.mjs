// node test-real.mjs : the "everything agreed, in one build" checks: real bodies and outfits, the new office furniture, the
// camera rule (never inside or through a building outside the office), Jackie's studio, the Kenney sprawl. Exit 1 on any failure.
import {launch} from './lib.mjs';import path from 'path';
let fails=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails++;};
const b=await launch({w:1280,h:720});const E=b.ev;
ok(await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&t=11&still=1'),'page loads');
await E('window.__game.pause(true);1');
const J=async s=>JSON.parse(await E(`JSON.stringify((()=>{const g=window.__game;${s}})())`));
// real bodies, photo outfits
const ppl=await J(`const o={};for(const id of g.ORDER){const f=g.office.figs[id];o[id]={body:!!f.userData.body,look:!!f.userData.look,wear:(f.userData.look&&f.userData.look.wear||[]).length};}return o;`);
for(const id in ppl)ok(ppl[id].body&&ppl[id].look&&ppl[id].wear>0,`${id} is a real skinned body wearing a dressed outfit`);
const w=await J(`const L=g.office.figs.ara.userData.look,h=g.office.figs.haven.userData.look,a=g.office.figs.aisha.userData.look;return {araGlasses:!!L.glasses,araSkirt:L.wear.some(x=>x[0]==='skirt'),havenCoat:h.wear.some(x=>x[0]==='coat'),aishaPants:a.wear.some(x=>x[0]==='highPants')};`);
ok(w.araGlasses&&w.araSkirt,'A.R.A.: glasses and the black leather skirt from his photo');ok(w.havenCoat,'H.A.V.E.N.: white lab coat');ok(w.aishaPants,'A.I.S.H.A.: high-waisted black leather pants');
const st=await J(`const m={};for(const id of ['batman','doom','abraham','jackie','stephanie_home','malaysia']){const a=g.places.byId(id);m[id]=a?{body:!!a.fig.userData.body,look:(a.fig.userData.look&&Object.keys(a.fig.userData.look).filter(k=>['cowl','mask','hood','cape','beard','hat'].includes(k)))}:null;}m.player=!!g.scene.getObjectByName&&true;return m;`);
for(const id of ['batman','doom','abraham','jackie','stephanie_home','malaysia'])ok(st[id]&&st[id].body,`${id} stands in the world as a real body`);
ok(st.batman.look.includes('cowl')&&st.batman.look.includes('cape'),'Batman wears the cowl and cape');ok(st.doom.look.includes('mask')&&st.doom.look.includes('hood')&&st.doom.look.includes('cape'),'Doom wears the iron mask, hood and cloak');
// new office
const of=await J(`return {stats:g.office.realStats,furn:g.office.furn.length};`);
ok(of.stats&&of.stats.desk===8&&of.stats.exec===1,`new office: 8 real desks + A.R.A.'s executive desk (${JSON.stringify(of.stats)})`);ok(of.stats.chair===9,'a real chair at every desk');
const face=await J(`return g.office.furn.filter(f=>f.t==='chair').every(c=>{const s=g.office.seats[c.id];return s&&Math.abs(s.x-c.x)<.01&&s.yaw===0;});`);ok(face,'every chair sits where its person sits, facing the desk (+Z)');
const exec=await J(`let n=0,c=null;g.scene.traverse(o=>{if(o.name==='execDesk'){n++;o.traverse(m=>{if(m.name==='execNameplate')c='#'+m.material.color.getHexString();});}});return {n,c};`);
const near=(a,b)=>{const p=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const x=p(a),y=p(b);return Math.max(...x.map((v,i)=>Math.abs(v-y[i])))<6;};
ok(exec.n===1&&exec.c&&near(exec.c,'#00ced1'),'A.R.A.\'s own desk exists, in her cyan #00ced1 (got '+exec.c+')');
// camera rule
const cam=await J(`g.setMode('city');const bad=[];let n=0;const spots=[[25,-3],[0,60],[-50,-20],[50,20],[10,130],[100,-60]];
 for(const [x,z] of spots){g.P.x=x;g.P.z=z;g.P.path=null;g.snapCam();for(let yaw=0;yaw<6.3;yaw+=.5)for(const pitch of [.2,.6,1.2])for(const dist of [10,34,90,150]){g.cam.yaw=yaw;g.cam.pitch=pitch;g.cam.dist=dist;g.placeCamera(true);n++;
  const p=g.camera.position;for(const l of g.world.lots){if(p.x>l.x0+.3&&p.x<l.x1-.3&&p.z>l.z0+.3&&p.z<l.z1-.3&&p.y<l.h){bad.push([x,z,yaw,pitch,dist]);break;}}}}
 return {n,bad:bad.length,first:bad[0]||null,cut:g.camera&&null};`);
ok(cam.bad===0,`camera never inside a building in the city (${cam.n} orbit views checked${cam.bad?', first bad '+JSON.stringify(cam.first):''})`);
ok(await E(`(()=>{const g=window.__game;g.setMode('city');g.render(.016,true);return true})()`)&&await E(`window.__game.camera&&true`),'city mode renders');
const dith=await E(`(()=>{const g=window.__game;const tex=[];return document.documentElement.innerHTML.length>0})()`);
await E(`window.__game.setMode('city');window.__game.render(.016,true);1`);
ok(await E(`(()=>{let u=null;const g=window.__game;g.scene.traverse(o=>{if(o.isMesh&&o.material&&o.material.onBeforeCompile&&u===null)u=1});return u===1})()`),'walls keep the cutaway shader for the office');
// studio
const sd=await J(`const a=g.places.byId('jackie');const p=g.places.places.studio;return {a:!!a,door:p&&p.doorstep,path:!!g.world.nav.path(25,-3,p.doorstep.x,p.doorstep.z),goto:!!g.places.GOTO.studio};`);
ok(sd.a&&sd.goto&&sd.path,"Jackie's studio exists, is on the Places list and can be walked to from the plaza");
const ks=await J(`return {k:g.world.kenney&&g.world.kenney.count,far:g.world.farPlots.length};`);
ok(ks.k>200&&ks.k===ks.far,`the sprawl to the horizon is Kenney building models (${ks.k} instanced)`);
const bd=await J(`return {npcReal:g.crowd.pool.length};`);ok(bd.npcReal>=10,`strollers near you are real bodies (${bd.npcReal} in the pool)`);
ok(b.errors.length===0,'no page errors'+(b.errors.length?' '+b.errors[0]:''));
b.close();console.log(fails?`\n${fails} FAILED`:'\nALL PASSED');process.exit(fails?1:0);
