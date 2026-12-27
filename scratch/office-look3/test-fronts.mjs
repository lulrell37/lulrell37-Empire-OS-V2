// node test-fronts.mjs: the Dec 18 picture fixes. ?q=low, 640x360, memory guard (lib.mjs). Checks: the modelled fronts, stands and beach
// things are placed and load; no tree's crown touches a building; the sand is walkable, above the paving, sloping into the water; traffic
// wheels roll by the distance driven and steer, on near and far models; his own car's wheels turn; no page errors.
import {launch,pageUrl} from './lib.mjs';import {buildNet} from './src/roads.js';import {roadMeshes,grassGeometry} from './src/roadmesh.js';
const b=await launch({w:640,h:360});let fail=0;const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fail++;};
await b.open(pageUrl()+'?q=low&capture=1&stream=1&t=11&still=1');
const J=async js=>JSON.parse(await b.ev(`(async()=>{const g=window.__game;const wait=ms=>new Promise(r=>setTimeout(r,ms));return JSON.stringify(await (async()=>{${js}})())})()`));
let r=await J(`const F=g.fronts();F.view(-25,0);for(let i=0;i<200;i++){F.update();await wait(30);if(F.models.studio_front.near&&F.models.tower_front.far)break;}let s;for(let i=0;i<200;i++){F.dirty=true;F.update();if(i%4===0)g.render(.05,true);/* the close-up shows once its shader is built, which needs pictures */s=F.stats();if(s.loaded.studio_front.near===1)break;await wait(30);}F.view(-30,70);for(let i=0;i<200;i++){F.update();await wait(30);if(Object.entries(F.models).every(([k,d])=>/restroom_park|truck/.test(k)||d.far))break;}return {counts:s.counts,studio:s.loaded.studio_front,why:[F.models.studio_front.near?1:0,F.models.studio_front.far?1:0],beach:Object.fromEntries(Object.entries(F.models).map(([k,d])=>[k,!!d.far]))}`);
console.log('  ',JSON.stringify(r));
ok(['studio_front','food_cart','restroom','restroom_park'].every(k=>r.counts[k]===1)&&r.counts.tower_front===2&&r.counts.food_truck===2,'every front and stand is placed once (the tower front twice: Empire Tower and his own tower; the food truck twice: the beach and the port)');
ok(r.studio.near===1,'The Studio entrance is drawn at full detail up close');
ok(['beach_umbrella','beach_lounger','lifeguard_tower','volleyball_net','dune_grass','beach_wrack'].every(k=>r.counts[k]>0&&r.beach[k]),'the beach has umbrellas, loungers, tower, net, grass and tide line, and they load');
r=await J(`return {fit:g.treeFit,over:g.treeOverlaps().slice(0,5),n:g.treesPlaced().length}`);console.log('  ',JSON.stringify(r));
ok(r.over.length===0&&r.n>200,`no crown touches a building (${r.n} trees; ${r.fit.moved} moved clear, ${r.fit.swapped} swapped for slim palms, ${r.fit.smaller} made smaller, ${r.fit.removed} taken out)`);
r=await J(`const R=g.world.beach,o=[];for(const q of R){const x=(q.x0+q.x1)/2;o.push([q.shore,g.groundY(x,74),q.shore?g.groundY(x,81.5):null,g.world.nav.free?null:null]);}const m=[];g.scene.traverse(s=>{if(s.name==='beach')m.push(s.geometry.attributes.position.count);});return {o,m}`);
console.log('  ',JSON.stringify(r));
ok(r.m.length>=1&&r.m.every(n=>n>5000)&&r.o.every(q=>q[1]>.15)&&r.o.some(q=>q[0]&&q[2]<-.02),'sand stands above the paving and runs down under the water where there is a shore');
// grass never under (or through) a street, and every kerb faces the road
{const net=buildNet(),RM=roadMeshes(net,{cityLand:[[-200,-200,200,77.4],[60,-440,246,-214]],suburb:[-200,94.6,200,470],bridges:[]}),k=RM.kerb;let bad=0;
  const inRoad=(x,z)=>{let c=false;for(const poly of net.road)for(const r of poly)for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c;};
  for(let i=0;i<k.i.length;i+=3){const [a,c,d]=[0,1,2].map(j=>k.i[i+j]*3),p=k.p,u=[0,1,2].map(q=>p[c+q]-p[a+q]),v=[0,1,2].map(q=>p[d+q]-p[a+q]);
    if((u[1]*v[2]-u[2]*v[1])*k.n[a]+(u[2]*v[0]-u[0]*v[2])*k.n[a+1]+(u[0]*v[1]-u[1]*v[0])*k.n[a+2]<-1e-7)bad++;}
  ok(bad===0,`every kerb piece faces the right way (${bad} wrong of ${k.i.length/3})`);
  const G=grassGeometry(net,[[-200,-200,200,77.4],[60,-440,246,-214],[-200,94.6,200,470]]),p=G.attributes.position.array,I=G.index.array;let tri=0,over=[],area=0;
  for(let i=0;i<I.length;i+=3){const [a,c,d]=[I[i]*3,I[i+1]*3,I[i+2]*3];tri++;const A1=Math.abs((p[c]-p[a])*(p[d+2]-p[a+2])-(p[c+2]-p[a+2])*(p[d]-p[a]))/2;area+=A1;if(A1<.002)continue;
    for(const [w0,w1,w2] of [[1/3,1/3,1/3],[.6,.2,.2],[.2,.6,.2],[.2,.2,.6]]){const x=p[a]*w0+p[c]*w1+p[d]*w2,z=p[a+2]*w0+p[c+2]*w1+p[d+2]*w2;
      if((x>-199&&x<199&&z>-199&&z<76.4)||(x>-199&&x<199&&z>95.6&&z<329)||inRoad(x,z))over.push([x|0,z|0]);}}
  ok(over.length===0&&area>5e7,`no grass under any street or the paved city (${tri} pieces, ${(area/1e6).toFixed(1)} km²${over.length?', over at '+JSON.stringify(over.slice(0,4)):''})`);}
r=await J(`const C=g.cars;for(let k=0;k<50;k++){g.step(.1);await wait(30);}const moving=C.cars.filter(c=>!c.parked&&c.vis),a=moving.map(c=>({c,x:c.x,z:c.z,r:c.roll||0,y:c.yaw}));
  g.step(.05);let n=0,good=0,turn=0;for(const q of a){const d=Math.hypot(q.c.x-q.x,q.c.z-q.z);if(d<.02||d>2)continue;n++;let dr=(q.c.roll-q.r);dr=Math.atan2(Math.sin(dr),Math.cos(dr));if(dr>0&&Math.abs(dr*.36-d)<d*.6)good++;}
  let near=0,far=0,tag=0;for(const d of Object.values(C.types))for(const [k,l] of [['near',d.near||[]],['far',d.far||[]]])for(const m of l)if(m.userData.roll){k==='near'?near++:far++;const w=m.geometry.attributes.aWheel.array;for(let i=3;i<w.length;i+=4)if(w[i]>0){tag++;break;}}
  let steer=0;for(let k=0;k<240&&steer<=.05;k++){g.step(.05);for(const c of C.cars)steer=Math.max(steer,Math.abs(c.steer||0));}/* until one of them turns a corner, 12 s at most */
  return {n,good,near,far,tag,steer,parked:C.cars.filter(c=>c.parked).every(c=>!c.roll)}`);console.log('  ',JSON.stringify(r));
ok(r.n>3&&r.good===r.n,`wheels roll by the distance driven on ${r.good}/${r.n} moving cars`);ok(r.near>0&&r.far>0&&r.tag===r.near+r.far,`wheel vertices found on ${r.near} near parts and ${r.far} far models`);ok(r.steer>.03,`front wheels steer in turns (up to ${r.steer.toFixed(2)} rad)`);ok(r.parked,'parked cars stand still');
ok(!(b.errors||[]).length,'no page errors'+((b.errors||[]).length?': '+b.errors.slice(0,3).join(' | '):''));
await b.close();console.log(fail?fail+' FAILED':'ALL PASS');process.exit(fail?1:0);
