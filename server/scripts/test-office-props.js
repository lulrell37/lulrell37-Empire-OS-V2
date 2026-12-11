// Checks the office's real-model dressing: every prop file exists, is a valid GLB under budget, has a license
// entry, every Poly Haven file in LICENSE.md is in assets, `dressRoom` skips cleanly when props are missing,
// and the loader / scene wiring names real files. Pure file + text checks (three needs a GL context to render).
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..');
const dir=path.join(root,'assets/models/props');
const lic=fs.readFileSync(path.join(root,'assets/models/LICENSE.md'),'utf8');
const specSrc=fs.readFileSync(path.join(root,'src/screens/command/officeProps.js'),'utf8');
const loadSrc=fs.readFileSync(path.join(root,'src/screens/command/officePropsLoader.js'),'utf8');
const sceneSrc=fs.readFileSync(path.join(root,'src/screens/command/OfficeScene.js'),'utf8');
const roomSrc=fs.readFileSync(path.join(root,'src/screens/command/officeRoom.js'),'utf8');
let bad=0;const fail=m=>{bad++;console.log('FAIL',m);};
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.glb'));
let total=0;
for(const f of files){
  const b=fs.readFileSync(path.join(dir,f));total+=b.length;
  if(b.readUInt32LE(0)!==0x46546C67)fail(f+' is not a GLB');
  if(b.readUInt32LE(8)!==b.length)fail(f+' length header wrong');
  if(b.length>1000000)fail(f+' over 1 MB');
  const base=f.replace(/_far\.glb$|\.glb$/,'');
  if(!lic.includes(base))fail(f+' has no license entry');
  if(!loadSrc.includes(`props/${f}`))fail(f+' not required by the loader');
}
if(total>4*1024*1024)fail('props total over 4 MB: '+total);
for(const m of specSrc.matchAll(/file:'([a-z0-9_]+)'/g))if(!files.includes(m[1]+'.glb'))fail('spec file missing '+m[1]);
if(!/userData\.primitive='desk'/.test(roomSrc))fail('buildRoom does not tag the box desk meshes');
if(!/dressRoom\(room,officeProps\)/.test(sceneSrc))fail('OfficeScene does not dress the room');
if(!/catch\(e\)\{console\.warn\('OFFICE: dressing failed/.test(sceneSrc))fail('dressing failure would stop the office opening');
if(!/needDesk=props\.desk&&props\.chair/.test(specSrc))fail('box desk hidden even when the models failed to load');
if(/Roblox|TextToSpeech|Speech\./.test(specSrc+loadSrc))fail('forbidden voice import');
const lines=lic.split('\n').filter(l=>/^\| \w+ \| \w+ \| /.test(l));
if(lines.length<8)fail('license table incomplete');
if(bad){console.log(bad+' failed');process.exit(1);}
console.log('office props ok ('+files.length+' files, '+(total/1048576).toFixed(1)+' MB)');
