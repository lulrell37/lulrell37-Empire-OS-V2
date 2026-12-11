// Checks the persona outfits: every look comes from a reference-photo line, uses only known garments, its person is on the
// female body in body-models.json, garment regions are sane, the dressing is guarded and no look can ask for a voice.
const fs=require('fs'),path=require('path');
const root=path.join(__dirname,'..','..');
const rd=f=>fs.readFileSync(path.join(root,f),'utf8');
const src=rd('src/screens/command/officeOutfits.js'),chr=rd('src/screens/command/officeCharacter.js');
const bodies=JSON.parse(rd('assets/persona-faces/body-models.json'));
let bad=0;const fail=m=>{bad++;console.log('FAIL',m);};
const garments=Object.fromEntries([...src.matchAll(/^  (\w+):\{region:\{bones:\[([^\]]*)\],y:\[([\d.]+),([\d.]+)\]\}/gm)].map(m=>[m[1],{bones:[...m[2].matchAll(/'(\w+)'/g)].map(x=>x[1]),lo:+m[3],hi:+m[4]}]));
if(Object.keys(garments).length<10)fail('garment table not parsed: '+Object.keys(garments).length);
for(const [n,g] of Object.entries(garments)){
  if(!(g.lo>=0&&g.hi<=1&&g.lo<g.hi))fail(`garment ${n} region ${g.lo}-${g.hi} is not inside the body`);
  for(const b of g.bones)if(!/^  (torso|arms|hands|thighs|calves|feet):/m.test(src.replace(/\n\s+/g,'\n  '))&&!src.includes(`${b}:[`))fail(`garment ${n} uses unknown bone group ${b}`);
}
const looksBlock=src.slice(src.indexOf('export const LOOKS={'),src.indexOf('export const LOOK_IDS'));
const ids=[...looksBlock.matchAll(/^  (\w+):\{src:'([^']+)'/gm)];
if(ids.length<10)fail('looks not parsed: '+ids.length);
for(const [,id,note] of ids){
  if(note.length<20)fail(id+' has no source line');
  if(/^(ara|haven|selene|muse1|stephanie|aisha)$/.test(id)&&bodies[id]!=='quaterniusFemale')fail(id+' has a look but is not on the female body in body-models.json');
}
for(const m of looksBlock.matchAll(/\['(\w+)',0x[0-9A-Fa-f]{6}/g))if(!garments[m[1]])fail('look wears unknown garment '+m[1]);
for(const need of['ara','haven','selene','muse1','stephanie','stephanieLab','aisha'])if(!ids.some(x=>x[1]===need))fail('missing look for '+need);
// his one change to a photo: A.R.A. in heels, not barefoot
const ara=looksBlock.slice(looksBlock.indexOf('  ara:{'),looksBlock.indexOf('  haven:{'));
if(!/'heels'/.test(ara))fail('A.R.A. has no heels (his change to her photo)');
if(!/glasses/.test(ara)||!/'updo'/.test(ara)||!/'skirt'/.test(ara))fail('A.R.A. lost her glasses / updo / skirt');
const lab=looksBlock.slice(looksBlock.indexOf('  stephanieLab:{'),looksBlock.indexOf('  aisha:{'));
if(!/'coat'/.test(lab)||!/trucker/.test(lab)||/'topLong'/.test(lab))fail('lab outfit must be lab coat, black pants, Jordans, trucker hat and replace the white sweatsuit');
if(!/try\{dressBody\(root,LOOKS\[persona\.id\]\);\}catch/.test(chr))fail('dressing is not guarded: an outfit error could stop the office opening');
if(!/!isMannequin&&LOOKS\[persona\.id\]/.test(chr))fail('outfits would also be put on the mannequin');
if(!/if\(!body\)return added/.test(src))fail('dressBody does not cope with a body it cannot find');
if(!/if\(!keep\.length\)return null/.test(src))fail('an empty garment region is not skipped');
if(/Speech\.|TextToSpeech|Roblox/.test(src))fail('forbidden voice import');
if(bad){console.log(bad+' failed');process.exit(1);}
console.log('office outfits ok ('+ids.length+' looks, '+Object.keys(garments).length+' garments)');
