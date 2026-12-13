// node estate-views.mjs [prefix] -> out/<prefix>-<view>.png: Wayne Manor and Castle Doom (Latveria) from fixed cameras
// Streamed build (dist/city, served by lib.mjs): &stream=1 keeps streaming on, and each view pulls in what's near its player and
// camera (window.__stream.near) before it renders, the way walking there would.
import {launch} from './lib.mjs';import path from 'path';
const pre=process.argv[2]||'estate';const only=process.argv[3];
const V={wayne:[[392,22,-18],[356,7,-74]],wayne_side:[[300,16,-40],[356,8,-74]],wayne_near:[[356,3,-40],[356,8,-62]],
  doom:[[540,40,-30],[540,18,-128]],doom_side:[[620,30,-60],[540,18,-128]],doom_gate:[[540,3,-72],[540,10,-100]],estates_aerial:[[330,140,90],[450,0,-70]],
  // interiors (camera inside, player left outside so the cutaway stays off); *_play = the game's own camera with the player inside
  in_wayne:[[356,6.5,-61],[356,3,-84]],in_wayne_fire:[[352,4.5,-66],[332,2.5,-76]],in_wayne_lib:[[358,5,-66],[380,2,-80]],in_wayne_dine:[[352,4.5,-74],[338,1,-62]],
  in_doom:[[540,7,-122.5],[540,4,-150]],in_doom_side:[[555,8,-123],[532,3,-146]],in_doom_throne:[[540,4,-137],[540,3,-150]],wayne_play:['play',[356,-70]],doom_play:['play',[540,-136]],
  villa:[[444,15,-12],[426,4,32]],villa_pool:[[366,13,72],[398,2,38]],villa_back:[[440,13,92],[428,4,40]],
  in_villa:[[426,6.5,22],[426,1.5,52]],in_villa_kitchen:[[424,4.6,31],[405,1.6,47]],in_villa_dine:[[428,4.4,40],[443,1.2,24]],villa_play:['play',[426,36]],steph_home:['play',[429,40]],in_villa_steph:[[431,2.2,48.5],[431,1.1,44]],
  chapel:[[292,15,-14],[264,6,26]],chapel_side:[[304,9,44],[266,5,28]],chapel_tower:[[236,5,-6],[252,13,12]],
  in_chapel:[[266,5.4,17.5],[266,1.6,44]],in_chapel_altar:[[261,3.2,33],[267,1.6,44]],chapel_play:['play',[266,30]],
  lab:['lab',[430,34,92],[430,0,40]],lab_atrium:['lab',[425,5,26],[414,.8,40]],lab_sci:['lab',[431,4.5,18],[418,.8,10]],lab_bay:['lab',[404,4.5,30],[392,.8,46]],lab_spec:['lab',[432,4.5,56],[420,.8,68]]};
const b=await launch({w:1280,h:720});
for(const t of [11,20.5]){await b.open('file://'+path.resolve('dist/empire-look3.html')+'?capture=1&still=1&stream=1&t='+t);
 for(let [n,[p,l]] of Object.entries(V)){if(only&&!n.startsWith(only))continue;if(t>12&&!['wayne','doom','in_wayne','in_doom','villa','villa_back','in_villa','chapel','in_chapel'].includes(n))continue;const play=p==='play',lab=p==='lab';if(lab){p=l;l=V[n][2];}
  await b.ev(`(async()=>{const g=window.__game;if(window.__stream){window.__stream.near(${play?l[0]:p[0]},${play?l[1]:p[2]});window.__stream.near(${play?l[0]:/^in_villa/.test(n)?426:l[0]},${play?l[1]:lab?l[2]:/^in_villa/.test(n)?-20:/^in_chapel/.test(n)?l[2]+400:l[2]+40});}if(window.__pbrReady)await window.__pbrReady();g.pause(true);g.setMode(${lab}?'lab':'city');g.P.x=${play?l[0]:/^in_villa/.test(n)?426:l[0]};g.P.z=${play?l[1]:lab?l[2]:/^in_villa/.test(n)?-20:/^in_chapel/.test(n)?l[2]+400:l[2]+40};g.snapCam&&g.snapCam();for(let i=0;i<4;i++){g.step(.2);g.render(.016,true);};g.render(.016,true);
   if(${play})return g.renderer.render(g.scene,g.camera);if(${/^in_(villa|chapel)/.test(n)}&&window.__CUT)window.__CUT.uOn.value=0;const c=g.camera;c.position.set(${play?0:[p[0],p[1]+(lab?-60:0),p[2]]});c.lookAt(${play?0:[l[0],l[1]+(lab?-60:0),l[2]]});c.fov=55;c.near=.3;c.far=6000;c.updateProjectionMatrix();g.renderer.render(g.scene,c);})()`);
  const f=`out/${pre}-${n}${t>12?'-night':''}.png`;await b.shot(f);console.log(f,b.errors.length?b.errors.slice(0,2):'ok');b.errors.length=0;}}
b.close();process.exit(0);
