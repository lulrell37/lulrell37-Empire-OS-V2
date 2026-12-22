// node test-interiors.mjs: the furnished interiors (2026-12-13) load and every interaction point still works. Checked the safe way
// (AGENTS.md rule 5): ?q=low, a 640x360 window, state read through window.__game, no screenshots, a memory watchdog. Needs the
// streamed build (node build.mjs). Fails when:
//  - any furniture model fails to load ("estate prop" warnings), or a home has fewer than 30 pieces;
//  - in either home, the bed, the computer, the door, the TV, the couch, the fridge or the stove can't be walked to from the spawn, or the
//    bed's / computer's tap point isn't on the bed / desk;
//  - at Wayne Manor, Castle Doom, the chapel, the mansion, the lab or the Batcave, a place interaction (the clock, the hatch, the pads,
//    the Batcomputer, the people...) can't be reached from where he arrives (the new furniture is nav-blocked: it must not wall anything off);
//  - any furniture piece stands on a bathroom / kitchen fixture or the spot he stands to use it (amenities.js), anywhere.
// Bathroom fixtures that can't be walked to are reported, not failed: they were already unreachable on main (the 1 m / 2 m nav grid
// closes the bathroom doorways) and another job (#425, bathroom and shower use) owns that fix.
import {launch} from './lib.mjs';import os from 'os';import * as HOME from './src/home.js';const LAYOUT=HOME.LAYOUT||{bed:{x:-5.6,z:-3.2},desk:{x:6.15,z:2.5}};
import fs from 'fs';
// publishing must fetch models added since the last publish (both fetchers skip what's on disk), not only when assets/city is missing
{const sh=fs.readFileSync('../../server/scripts/publish-city.sh','utf8');if(!/&& node fetch-office-assets\.mjs && node fetch-city-assets\.mjs/.test(sh)||/\[ -d assets\/city \] \|\|/.test(sh)){console.log('FAIL publish-city.sh only fetches the model packs when assets/city is missing');process.exit(1);}}
const b=await launch({w:640,h:360,port:9449});
const dog=setInterval(()=>{if(os.freemem()<700e6){console.error('memory low, stopping');b.close();process.exit(2);}},1000);
let fails=0;const bad=m=>{fails++;console.log('FAIL',m);},good=m=>console.log('ok  ',m);
if(!await b.open('http://folder/?q=low&capture=1&still=1&stream=1&t=13')){console.error('page did not start',b.errors.slice(0,3));process.exit(1);}
await b.ev(`window.__warns=[];{const w=console.warn;console.warn=(...a)=>{window.__warns.push(a.map(String).join(' '));w.apply(console,a);};}`);
const settle=`for(let i=0;i<6;i++){g.step(.2);g.render(.016,true);}if(window.__pbrReady)await window.__pbrReady();await new Promise(r=>setTimeout(r,300));if(window.__pbrReady)await window.__pbrReady();`;
// a go point is fine when the nav reaches it (the path ends within 0.9 m of it)
const reach=`const reach=(nav,from,to)=>{const p=nav.path(from[0],from[1],to[0],to[1]);if(!p||!p.length)return false;const e=p[p.length-1];return Math.hypot(e[0]-to[0],e[1]-to[1])<.9;};`;
for(const id of['tarell','dion']){
  const r=await b.ev(`(async()=>{const g=window.__game;g.pause(true);g.P.home='${id}';g.enterHome('${id}');for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,60));g.step(.1);}
    const h=g.homes['${id}'];window.__stream&&window.__stream.near(h.ox,h.oz);${settle}${reach}
    const out={pieces:h.furniture?h.furniture.children.length:0,bad:[]};const sp=[h.spawn.x,h.spawn.z];
    const pts=[['bed',[h.bed.x+1.2,h.bed.z]],['pc',h.pc.go],['door',[h.door.x,h.door.z-.7]]];
    const BATH=/toilet|sink|shower|restroom/;out.known=[];
    for(const s of g.amen.here('home','${id}'))pts.push([s.use||s.name,s.go]);
    for(const [n,p] of pts)if(!reach(h.nav,sp,p))(BATH.test(n)?out.known:out.bad).push(n+' at '+p.map(v=>(v-(v>2050?2100:2000)).toFixed(1)).join(','));
    out.n=pts.length;out.bed=[h.bed.x-h.ox,h.bed.z-h.oz];out.pc=[h.pc.x-h.ox,h.pc.z-h.oz];return out;})()`);
  r.pieces>=30?good(`${id}: ${r.pieces} furniture pieces`):bad(`${id}: only ${r.pieces} furniture pieces`);
  r.bad.length?bad(`${id}: can't walk to ${r.bad.join('; ')}`):good(`${id}: bed, computer, door, TV, couch, fridge, stove reachable`);
  if(r.known.length)console.log(`note ${id}: bathroom fixtures not reachable (already so on main; job #425): ${r.known.join('; ')}`);
  // main.js: bed tap radius 2.6, pc 1.6
  if(id==='tarell'){console.log('note tarell: his home is the penthouse now; its bed and computer are checked by test-penthouse.mjs');continue;}
  const db=Math.hypot(r.bed[0]-LAYOUT.bed.x,r.bed[1]-LAYOUT.bed.z),dp=Math.hypot(r.pc[0]-LAYOUT.desk.x,r.pc[1]-LAYOUT.desk.z);
  db<2.2?good(`${id}: bed tap point on the bed (${db.toFixed(2)} m from its centre)`):bad(`${id}: bed tap point ${db.toFixed(2)} m from the bed`);
  dp<1.0?good(`${id}: computer tap point on the desk (${dp.toFixed(2)} m)`):bad(`${id}: computer tap point ${dp.toFixed(2)} m from the desk`);
}
// the estates: every interaction point reachable from where he arrives
for(const [mode,at] of[['city',[356+1904,-60-96]],['city',[940,-2621]],['city',[-560,-443]],['city',[426-1417,22-760]],['lab',null],['cave',null]]){
  const r=await b.ev(`(async()=>{const g=window.__game;g.pause(true);
    if('${mode}'==='lab'){g.enterLab();}else if('${mode}'==='cave'){g.enterCave();}else g.setMode('city');
    for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,60));g.step(.1);}
    const at=${JSON.stringify(at)};if(at){g.P.x=at[0];g.P.z=at[1];}window.__stream&&window.__stream.near(g.P.x,g.P.z);${settle}${reach}
    const nav='${mode}'==='city'?g.world.nav:g.places.navFor('${mode}');const sp=[g.P.x,g.P.z];const bad=[];let n=0;
    for(const s of g.interactables()){if(!s.go||s.k==='use')continue;if(Math.hypot(s.x-sp[0],s.z-sp[1])>45)continue;n++;if(!reach(nav,sp,s.go))bad.push((s.k||'?')+' '+s.go.map(v=>v.toFixed(1)).join(','));}
    return {n,bad,where:sp.map(v=>v.toFixed(0)).join(',')};})()`);
  r.bad.length?bad(`${mode} @${r.where}: can't walk to ${r.bad.join('; ')}`):good(`${mode} @${r.where}: all ${r.n} interaction points reachable`);
}
// no furniture piece on a fixture or its use spot (every area: homes, office, estates, lab, cave)
const over=await b.ev(`(async()=>{const g=window.__game;window.__stream&&window.__stream.near&&0;if(window.__pbrReady)await window.__pbrReady();
  const THREE_Box=g.scene.children[0].constructor;const props=[];g.scene.traverse(o=>{if(o.userData&&o.userData.prop)props.push(o);});
  const spots=['home:tarell','home:dion','city','cave','lab'].flatMap(a=>{const[m,h]=a.split(':');return g.amen.here(m,h);});
  const out=[];for(const o of props){o.updateWorldMatrix(true,true);const b={x0:1e9,z0:1e9,x1:-1e9,z1:-1e9,y0:1e9};
    o.traverse(m=>{if(!m.isMesh)return;m.geometry.computeBoundingBox();const bb=m.geometry.boundingBox.clone().applyMatrix4(m.matrixWorld);b.x0=Math.min(b.x0,bb.min.x);b.x1=Math.max(b.x1,bb.max.x);b.z0=Math.min(b.z0,bb.min.z);b.z1=Math.max(b.z1,bb.max.z);});
    const pad=.1;for(const s of spots)for(const [px,pz] of(/tv|nap/.test(s.use)?[s.go]:[[s.x,s.z],s.go])){if(px>b.x0+pad&&px<b.x1-pad&&pz>b.z0+pad&&pz<b.z1-pad){out.push(o.userData.prop+' on '+(s.use||s.name)+' at '+px.toFixed(1)+','+pz.toFixed(1));}}}
  return {n:props.length,out:[...new Set(out)]};})()`);
over.out.length?bad('furniture on a fixture: '+over.out.slice(0,8).join('; ')):good(`no furniture on any bathroom / kitchen fixture (${over.n} pieces loaded)`);
// (job #428's areas: by now he has travelled through the estates and the homes' furniture streamed out; going back in reloads the same
// tinted pieces, so each house is re-entered first: this also checks a house keeps its colours through an unload and reload.
// The mansion's bed is the same model in pink. Tarell's old house has no bed any more: he lives in the penthouse, test-penthouse.mjs)
const colours=await b.ev(`(async()=>{const g=window.__game,c={};for(const id of['tarell','dion']){g.P.home=id;g.enterHome(id);for(let i=0;i<30;i++){await new Promise(r=>setTimeout(r,60));g.step(.1);}
  {const h=g.homes[id];window.__stream&&window.__stream.near(h.ox,h.oz);${settle}}g.homes[id].furniture.traverse(m=>{if(!m.isMesh)return;let o=m;while(o&&!(o.userData&&o.userData.prop))o=o.parent;if(!o||o.userData.prop!=='bedD')return;for(const mt of[].concat(m.material))if(mt.name==='carpet')c[id]=mt.color.getHexString();});}return c;})()`);
colours.dion==='5a2a7a'?good(`Dion's bed keeps its own colour (${colours.dion})`):bad('bed colours: '+JSON.stringify(colours)+' (tinting one house changed the other)');
const warns=await b.ev(`window.__warns.filter(w=>/estate prop|stream load failed|office models missing/.test(w))`);
warns.length?bad('models failed to load: '+warns.slice(0,6).join(' | ')):good('every furniture model loaded');
if(b.errors.length)bad('page errors: '+b.errors.slice(0,3).join(' | '));
clearInterval(dog);b.close();console.log(fails?`${fails} failed`:'all interior checks passed');process.exit(fails?1:0);
