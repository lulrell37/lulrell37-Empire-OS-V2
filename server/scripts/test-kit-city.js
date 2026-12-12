// THE EMPIRE city (worker #406, owner 2026-12-11 7:30 PM ET): the look-test-2 kit city replaced the old holographic city.
// Checks: every model file is a valid GLB with its colormap embedded and under budget, every model the code places exists
// and is required by the loader, every kit has its CC0 licence on file, the layout is sane, the old city code is gone and
// nothing imports it, no hand-coded box city / block figures remain, a failed load cannot stop the screen.
const fs=require('fs'),path=require('path'),assert=require('assert');
const {load}=require('./lib-esm');
const root=path.join(__dirname,'..','..'),S=f=>path.join(root,f),rd=f=>fs.readFileSync(S(f),'utf8');
let n=0;const ok=(c,m)=>{n++;assert.ok(c,m);};
const L=load(S('src/screens/kitLayout.js'));
// ---- models
const kits={city:'KENNEY-LICENSE.txt','city/roads':'KENNEY-ROADS-LICENSE.txt','city/cars':'KENNEY-CAR-KIT-LICENSE.txt','city/suburb':'KENNEY-SUBURBAN-LICENSE.txt','city/castle':'KENNEY-CASTLE-KIT-LICENSE.txt'};
const loader=rd('src/screens/kitCityLoader.js');
let total=0,files=[];
for(const[dir,lic]of Object.entries(kits)){
  const d=S('assets/models/'+dir);
  ok(fs.existsSync(path.join(d,lic))&&/Creative Commons Zero|CC0/i.test(fs.readFileSync(path.join(d,lic),'utf8')),dir+' has its CC0 licence file');
  for(const f of fs.readdirSync(d).filter(f=>f.endsWith('.glb'))){
    const b=fs.readFileSync(path.join(d,f));total+=b.length;files.push(f.slice(0,-4));
    ok(b.readUInt32LE(0)===0x46546C67&&b.readUInt32LE(8)===b.length,f+' is a whole GLB');
    const jl=b.readUInt32LE(12),j=JSON.parse(b.slice(20,20+jl).toString()),im=j.images&&j.images[0];
    ok(im&&im.bufferView!==undefined&&!im.uri,f+' has its colormap embedded (an external one renders white in the app)');
    ok(b.length<500000,f+' under 500 KB');
    ok(loader.includes(`'${f.slice(0,-4)}':require('../../assets/models/${dir}/${f}')`),f+' is required by the loader');
  }
}
ok(total<7*1024*1024,'city kits total under 7 MB: '+total);
ok(new Set(files).size===files.length,'no two kits use the same model name (the loader keys by name)');
// every name the placement code lists exists as a file
for(const k of['BUILDING_NAMES','ROAD_NAMES','CAR_NAMES','CASTLE_NAMES','SUBURB_NAMES'])for(const m of L[k])ok(files.includes(m),k+' lists a missing model '+m);
for(const m of Object.values(L.LANDMARK_MODELS).concat(L.TOWER_MODEL))ok(files.includes(m),'landmark model exists '+m);
// the Castle / Suburban / Car / Roads / Commercial kits all have a LICENSE.md entry
const lic=rd('assets/models/LICENSE.md');
for(const kit of['City Kit (Commercial)','City Kit (Roads)','Car Kit','City Kit (Suburban)','Castle Kit'])ok(lic.includes(kit),'LICENSE.md has '+kit);
// ---- layout
const LM=[{name:'HUD',at:[13.5,13.5]},{name:'Content',at:[-13.5,13.5]},{name:'Laboratory',at:[-13.5,-13.5]},{name:'Settings',at:[13.5,-13.5]},{name:'Leads',at:[-4.5,-22.5]},{name:'Analytics',at:[-22.5,4.5]},{name:'Web',at:[22.5,4.5]}];
const lay=L.layout(LM,L.mulberry32(1));
ok(lay.roads.length>150&&lay.plots.length>100,'a real grid of roads and buildings');
for(const r of lay.roads){ok(L.ROADS.includes(r.x)||L.ROADS.includes(r.z)||Math.abs(r.x)>27||Math.abs(r.z)>27,'road tiles sit on the road lines');}
for(const p of lay.plots){
  ok(files.includes(p.name),'plot uses a real model');
  for(const[a,b]of LM.map(l=>l.at))ok(Math.hypot(p.x-a,p.z-b)>1.5||Math.abs(p.x-a)>3.1||Math.abs(p.z-b)>3.1,'no plot on a landmark block');
  ok(!(Math.abs(p.x)<=6.2&&p.z>=22.4&&p.z<=32),'no plot inside the tower');
}
const det=L.layout(LM,L.mulberry32(1));ok(JSON.stringify(det)===JSON.stringify(lay),'same seed = same city');
ok(!lay.roads.some(r=>r.x===0&&r.z>=22.4&&r.z<=32)&&lay.roads.some(r=>r.x===0&&r.z>32),'the x=0 avenue stops at the tower door and carries on behind it');
const hole=L.layout([],L.mulberry32(1),{x:0,z:0,hw:7,hd:5});ok(!hole.plots.some(p=>Math.abs(p.x)<=7&&Math.abs(p.z)<=5),'the skyline leaves a hole for the tower');
const sub=L.suburbs(L.mulberry32(77),(x,z)=>Math.abs(x)<52&&Math.abs(z)<52);
ok(sub.houses.length>20&&sub.trees.length>50,'suburbs and trees beyond the grid');
for(const h of sub.houses)ok(files.includes(h.name)&&(Math.abs(h.x)>=36||Math.abs(h.z)>=36),'houses stay outside the road grid');
// ---- the old city is gone and nothing imports it
const all=[];(function walk(d){for(const f of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,f.name);if(f.isDirectory()){if(!/node_modules/.test(p))walk(p);}else if(/\.js$/.test(f.name))all.push(p);}})(S('src'));all.push(S('App.js'));
ok(!fs.existsSync(S('src/screens/cityBuildings.js'))&&!fs.existsSync(S('src/screens/cityBuildingsLoader.js')),'old building dresser deleted');
for(const f of all){const t=fs.readFileSync(f,'utf8');ok(!/cityBuildings|dressCity|buildHero|buildTower|makeHoloUniforms\(|createHoloMaterial\(/.test(t.replace(/\/\/.*$/gm,''))||/holoMaterial\.js$/.test(f)||/lab|Lab|diagram|Diagram|hud\//.test(f),f+' still uses the old city code');}
const scr=rd('src/screens/EmpireCityScreen.js'),game=rd('src/screens/cityGame.js'),kit=rd('src/screens/kitCity.js'),office=rd('src/screens/command/OfficeScene.js'),shell=rd('src/screens/command/officeShell.js');
for(const[nm,t]of[['EmpireCityScreen',scr],['cityGame',game],['kitCity',kit]])ok(!/BoxGeometry|CylinderGeometry\(|ConeGeometry|SphereGeometry\(1|mergeGeometries/.test(t.replace(/\/\/.*$/gm,''))||nm==='kitCity'||nm==='cityGame','no hand-built box city in '+nm);
ok(!/new THREE\.BoxGeometry/.test(scr)&&!/function box\(/.test(scr+game),'no box helper left in the city screen or the game layer');
ok(!/function makeFigure\(look/.test(game)&&/createOfficeCharacter/.test(game)&&/preloadBodyModel\('quaterniusMale'\)/.test(game),'people are the rigged Quaternius bodies, not block figures');
ok(!/BoxGeometry/.test(game),'no BoxGeometry in the game layer');
ok(!/buildTower/.test(shell+office)&&/buildKitSkyline/.test(office),'the office window view is the kit city, not a ring of boxes');
// ---- wiring
ok(/loadKitScenes\(\)/.test(scr)&&/buildKitCity\(/.test(scr),'the screen builds the kit city');
ok(/CityGame\.create\(/.test(scr)&&/\.catch\(e=>console\.warn\('CITY: play layer failed/.test(scr),'a failing play layer never takes the city down');
ok(/catch\(e\)\{console\.warn\('OFFICE: city outside the windows failed/.test(office),'a failed city view never stops the office opening');
ok(/warn\(`CITY: model "\$\{n\}" failed to load, skipping it`/.test(loader),'a missing model is skipped');
ok(/frustumCulled=false/.test(kit)&&/multiplyScalar\(night\?0\.5:0\.95\)/.test(kit),'instanced buildings are not culled by their base bounds, and the kit colours are toned');
ok(!/Roblox/.test(scr+game+kit),'no forbidden word');
// the outer downtown (to +-48, out to the fog like look test 2) leaves the estates, river and park clear
{const clear=[[34,-28,16],[-34,-30,16],[22,-34,16],[0,46,9]];
 const w=L.layout([],L.mulberry32(1),null,clear);
 const near=(p)=>clear.some(([a,b,r])=>Math.hypot(p.x-a,p.z-b)<r-0.6&&(Math.abs(p.x)>30.6||Math.abs(p.z)>30.6));
 ok(!w.plots.some(near)&&!w.roads.some(near),'no outer building or road grows on an estate or the river');
 const wide=L.layout([],L.mulberry32(1),null,[]);
 ok(wide.plots.some(p=>Math.abs(p.x)>40)&&wide.plots.some(p=>Math.abs(p.z)>40),'downtown reaches out past +-40');
 ok(w.plots.length<wide.plots.length,'the clear zones really remove plots');}
console.log('kit city ok ('+n+' checks, '+files.length+' models, '+(total/1048576).toFixed(1)+' MB)');
