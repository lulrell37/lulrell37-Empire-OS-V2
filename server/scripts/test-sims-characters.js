// Sims-style characters: spec <-> files <-> body-models <-> app maps stay in step; GLBs are real skinned models.
const fs=require('fs'),path=require('path');const R=p=>path.join(__dirname,'..','..',p);
let fail=0;const ok=(c,m)=>{if(!c){console.log('FAIL',m);fail++;}else console.log('ok',m);};
const specs=JSON.parse(fs.readFileSync(R('tools/characters/characters.json'),'utf8'));
const bm=JSON.parse(fs.readFileSync(R('assets/persona-faces/body-models.json'),'utf8'));
const app=fs.readFileSync(R('src/screens/command/officeCharacter.js'),'utf8');
const ids=Object.keys(specs);ok(ids.length===14,'14 characters specced');
// Dion's family (who: family) are fictional game people: no photo, not in the office app's body maps (the city game loads them).
const FAMILY=['elisa','dina','deandre','dino'];FAMILY.forEach(id=>ok(specs[id]&&specs[id].who==='family'&&specs[id].photo===null,id+' specced as family, no photo'));
const BONES=['pelvis','spine_01','Head','upperarm_l','thigh_r','foot_l'];
function glb(f){const b=fs.readFileSync(f);ok(b.readUInt32LE(0)===0x46546c67,f+' is glTF');const len=b.readUInt32LE(12);return JSON.parse(b.slice(20,20+len).toString());}
// Dion's family's models are too big for git and stay in the game workspace (.wt/game): checked wherever they are, said out loud where not.
const AWAY=FAMILY.filter(id=>!fs.existsSync(R(`assets/models/characters/${id}.glb`)));const here=AWAY.length===FAMILY.length?ids.filter(id=>!AWAY.includes(id)):ids;
if(here!==ids)console.log('NOT CHECKED HERE (models only in the game workspace): '+AWAY.join(', '));
for(const id of here){
  for(const [suf,max] of [['',8e6],['_lod',2.5e6]]){const f=R(`assets/models/characters/${id}${suf}.glb`);
    ok(fs.existsSync(f),id+suf+' exists');if(!fs.existsSync(f))continue;ok(fs.statSync(f).size<max,id+suf+' size cap');
    const j=glb(f);ok((j.skins||[]).length===1,id+suf+' has one skin');
    const names=(j.nodes||[]).map(n=>n.name);ok(BONES.every(b=>names.includes(b)),id+suf+' has the Quaternius bones');
    ok(!(j.animations||[]).length,id+suf+' carries no clips (shared library)');}
  const fam=specs[id].who==='family';
  ok((fam||specs[id].photo)&&specs[id].name,id+(fam?' has a name':' has photo+name'));
  if(fam)continue;
  if(!id.startsWith('resident')&&id!=='muse1')ok(bm[id]===`char_${id}`||(bm[id]&&bm[id].includes(id)),id+' mapped in body-models.json');
  ok(app.includes(`char_${id}`),id+' in officeCharacter ALT/HI maps');
}
// false-positive guards: non-photo personas must keep their old bodies
// (atlas has a body in the city game since 2026-12-18, tools/characters/ara_hq; the office app's own map still gives her none)
for(const id of ['jarvis','atlas','rogue','talon'])ok(!bm[id]||!String(bm[id]).startsWith('char_'),id+' (no photo) not given a character body');
ok(fs.existsSync(R('assets/models/characters/LICENSE.md')),'licence file present');
const lic=fs.readFileSync(R('assets/models/characters/LICENSE.md'),'utf8');ok(/CC-BY/.test(lic)&&/MakeHuman/.test(lic)&&/Quaternius/.test(lic),'licence names MakeHuman, CC-BY and Quaternius');
process.exit(fail?1:0);
