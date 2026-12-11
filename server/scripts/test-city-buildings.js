// Checks the city's real buildings: every GLB is valid, has its colormap embedded (Kenney ships it as an external
// file, which the app can't load: buildings came out white), is under budget, is listed in the loader and the licence;
// every model name the placement code uses exists; the holo blocks stay as the fallback; a failed load can't stop the city.
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..');
const dir=path.join(root,'assets/models/city');
const rd=f=>fs.readFileSync(path.join(root,f),'utf8');
const src=rd('src/screens/cityBuildings.js'),ldr=rd('src/screens/cityBuildingsLoader.js'),scr=rd('src/screens/EmpireCityScreen.js'),lic=rd('assets/models/LICENSE.md');
let bad=0;const fail=m=>{bad++;console.log('FAIL',m);};
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.glb'));
let total=0;
for(const f of files){
  const b=fs.readFileSync(path.join(dir,f));total+=b.length;
  if(b.readUInt32LE(0)!==0x46546C67)fail(f+' is not a GLB');
  if(b.readUInt32LE(8)!==b.length)fail(f+' length header wrong');
  const jl=b.readUInt32LE(12),j=JSON.parse(b.slice(20,20+jl).toString());
  const im=j.images&&j.images[0];
  if(!im||im.bufferView===undefined||im.uri)fail(f+' colormap not embedded (would render white in the app)');
  if(b.length>500000)fail(f+' over 500 KB');
  if(!ldr.includes(`'${f.slice(0,-4)}':require(`))fail(f+' not required by the loader');
}
if(total>4*1024*1024)fail('city models total over 4 MB: '+total);
const names=[...src.matchAll(/export const (MID|WIDE|SKY|LOW|LOW_WIDE)=\[([^\]]*)\]/g)].flatMap(m=>[...m[2].matchAll(/'([^']+)'/g)].map(x=>x[1]));
if(names.length<20)fail('model lists look wrong: '+names.length);
for(const n of names)if(!files.includes(n+'.glb'))fail('placement uses a missing model '+n);
for(const f of files)if(!names.includes(f.slice(0,-4)))fail(f+' is shipped but never placed (dead weight)');
if(!fs.existsSync(path.join(dir,'KENNEY-LICENSE.txt'))||!/Creative Commons|CC0/i.test(rd('assets/models/city/KENNEY-LICENSE.txt')))fail('Kenney licence text missing');
if(!/City Kit \(Commercial\)/.test(lic))fail('LICENSE.md has no entry for the city models');
// wiring
if(!/pivot\.userData\.holoBuildings=\[facadeMesh,trimMesh,facadeEdges\]/.test(scr))fail('holo blocks are not kept as the fallback');
if(!/pivot\.userData\.plots=plots/.test(scr)||!/plots\.push\(/.test(scr))fail('plots are not recorded for the real models');
if(!/dressCity\(city\.pivot/.test(scr)||!/catch\(e\)\{console\.warn\('CITY: dressing failed/.test(scr))fail('city dressing is not guarded: a failure could stop the city opening');
if(!/\.catch\(e=>console\.warn\('CITY: building models failed/.test(scr))fail('a failed model load is not caught');
if(!/if\(!plots\.length\|\|!have\.length\)return null/.test(src))fail('dressCity hides the holo blocks even when nothing loaded');
if(!/for\(const m of city\.userData\.holoBuildings\|\|\[\]\)m\.visible=false/.test(src))fail('holo blocks never hidden after the real ones are in');
if(!/frustumCulled=false/.test(src))fail('instanced buildings can be culled by their base bounds');
if(!/multiplyScalar\(0\.66\)/.test(src))fail('building colours not dimmed (the kit clips to white under the city lights)');
if(/Speech\.|TextToSpeech|Roblox/.test(src+ldr))fail('forbidden voice import');
if(bad){console.log(bad+' failed');process.exit(1);}
console.log('city buildings ok ('+files.length+' models, '+(total/1048576).toFixed(1)+' MB)');
